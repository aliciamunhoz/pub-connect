import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

const ROUTE = '/api/db'
const MAX_BODY = 10 * 1024 * 1024

type Options = { file: string; seed: string }

function sendJson(res: ServerResponse, status: number, body: string) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('Pedido demasiado grande.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf-8')))
    req.on('error', reject)
  })
}

function isAppData(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const data = value as Record<string, unknown>
  return ['users', 'events', 'registrations', 'groups'].every((key) => Array.isArray(data[key]))
}

export function jsonDb(options: Options): Plugin {
  let file = ''
  let seed = ''
  let queue: Promise<unknown> = Promise.resolve()

  const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task)
    queue = run.catch(() => undefined)
    return run
  }

  const seedHash = async () => createHash('sha1').update(await readFile(seed)).digest('hex')

  const marker = () => `${file}.seed`

  const restoreSeed = async () => {
    await mkdir(dirname(file), { recursive: true })
    await copyFile(seed, file)
    await writeFile(marker(), await seedHash(), 'utf-8')
  }

  const isCurrent = async () => {
    if (!existsSync(file) || !existsSync(marker())) return false
    return (await readFile(marker(), 'utf-8')).trim() === (await seedHash())
  }

  const read = () =>
    exclusive(async () => {
      if (!(await isCurrent())) await restoreSeed()
      return readFile(file, 'utf-8')
    })

  const write = (contents: string) =>
    exclusive(async () => {
      await mkdir(dirname(file), { recursive: true })
      const temp = `${file}.tmp`
      await writeFile(temp, contents, 'utf-8')
      await rename(temp, file)
    })

  const reset = () =>
    exclusive(async () => {
      await restoreSeed()
      return readFile(file, 'utf-8')
    })

  return {
    name: 'upb-connect:json-db',
    apply: 'serve',
    configResolved(config) {
      file = resolve(config.root, options.file)
      seed = resolve(config.root, options.seed)
    },
    config() {
      return { server: { watch: { ignored: [`**/${options.file}`, `**/${options.file}.tmp`, `**/${options.file}.seed`] } } }
    },
    configureServer(server) {
      server.middlewares.use(ROUTE, (req, res) => {
        const path = (req.url ?? '/').split('?')[0]
        const handle = async () => {
          if (path === '/' && req.method === 'GET') {
            sendJson(res, 200, await read())
            return
          }
          if (path === '/' && req.method === 'PUT') {
            const body = await readBody(req)
            let parsed: unknown
            try {
              parsed = JSON.parse(body)
            } catch {
              sendJson(res, 400, JSON.stringify({ error: 'JSON inválido.' }))
              return
            }
            if (!isAppData(parsed)) {
              sendJson(res, 400, JSON.stringify({ error: 'Os dados não têm o formato esperado.' }))
              return
            }
            await write(`${JSON.stringify(parsed, null, 2)}\n`)
            res.statusCode = 204
            res.end()
            return
          }
          if (path === '/reset' && req.method === 'POST') {
            sendJson(res, 200, await reset())
            return
          }
          sendJson(res, 405, JSON.stringify({ error: 'Método não suportado.' }))
        }
        handle().catch((err: unknown) => {
          server.config.logger.error(`[json-db] ${err instanceof Error ? err.message : String(err)}`)
          if (!res.headersSent) sendJson(res, 500, JSON.stringify({ error: 'Não foi possível guardar os dados.' }))
        })
      })
    },
  }
}
