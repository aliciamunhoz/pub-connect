import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

/** Caminho do endpoint que expõe a base de dados ao front-end. */
const ROUTE = '/api/db'
/** Tamanho máximo aceite num PUT (10 MB), para não encher a memória com pedidos enormes. */
const MAX_BODY = 10 * 1024 * 1024

/**
 * `file` é o ficheiro onde os dados são gravados; `seed` é o JSON de demonstração que serve de ponto de partida.
 */
type Options = { file: string; seed: string }

/** Responde com JSON e desativa a cache, para o browser ler sempre a versão mais recente. */
function sendJson(res: ServerResponse, status: number, body: string) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

/** Lê o corpo do pedido em memória, rejeitando-o se passar de `MAX_BODY`. */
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

/** Validação mínima: o JSON recebido tem de ter as coleções principais da app. */
function isAppData(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const data = value as Record<string, unknown>
  return ['users', 'events', 'registrations', 'groups'].every((key) => Array.isArray(data[key]))
}

/**
 * Plugin do Vite que, só em `npm run dev`, guarda os dados da app num ficheiro JSON.
 *
 * - `GET /api/db` devolve o ficheiro (criado a partir do seed se não existir ou se o seed mudou).
 * - `PUT /api/db` substitui o ficheiro inteiro.
 * - `POST /api/db/reset` volta a copiar o seed.
 */
export function jsonDb(options: Options): Plugin {
  let file = ''
  let seed = ''
  let queue: Promise<unknown> = Promise.resolve()

  /** Fila simples: leituras e escritas correm uma de cada vez, para nunca ler um ficheiro a meio de ser gravado. */
  const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
    // Corre a tarefa depois da anterior, quer esta tenha corrido bem ou mal.
    const run = queue.then(task, task)
    // Um erro numa tarefa não pode bloquear as seguintes.
    queue = run.catch(() => undefined)
    return run
  }

  /** Impressão digital do seed; quando o `data.json` muda, o ficheiro de dados é recriado. */
  const seedHash = async () => createHash('sha1').update(await readFile(seed)).digest('hex')

  const marker = () => `${file}.seed`

  const restoreSeed = async () => {
    await mkdir(dirname(file), { recursive: true })
    await copyFile(seed, file)
    // Guarda o hash do seed usado, para saber mais tarde se o seed mudou.
    await writeFile(marker(), await seedHash(), 'utf-8')
  }

  /** O ficheiro só é válido se existir e tiver sido criado a partir da versão atual do seed. */
  const isCurrent = async () => {
    if (!existsSync(file) || !existsSync(marker())) return false
    return (await readFile(marker(), 'utf-8')).trim() === (await seedHash())
  }

  const read = () =>
    exclusive(async () => {
      // Primeira leitura ou seed alterado: recria o ficheiro a partir do seed.
      if (!(await isCurrent())) await restoreSeed()
      return readFile(file, 'utf-8')
    })

  /** Grava primeiro num ficheiro temporário e depois renomeia, para o ficheiro final nunca ficar meio escrito. */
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
    /** Impede o Vite de recarregar a página sempre que o ficheiro de dados é gravado. */
    config() {
      return { server: { watch: { ignored: [`**/${options.file}`, `**/${options.file}.tmp`, `**/${options.file}.seed`] } } }
    },
    configureServer(server) {
      server.middlewares.use(ROUTE, (req, res) => {
        // O Vite já removeu o prefixo `/api/db`, por isso `path` é `/` ou `/reset`.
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
            // Recusa dados com outro formato, para nunca estragar o ficheiro com um pedido errado.
            if (!isAppData(parsed)) {
              sendJson(res, 400, JSON.stringify({ error: 'Os dados não têm o formato esperado.' }))
              return
            }
            // Grava formatado, para o ficheiro ser fácil de ler e comparar no editor.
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
        // Qualquer erro inesperado é registado na consola do Vite e devolvido como 500.
        handle().catch((err: unknown) => {
          server.config.logger.error(`[json-db] ${err instanceof Error ? err.message : String(err)}`)
          if (!res.headersSent) sendJson(res, 500, JSON.stringify({ error: 'Não foi possível guardar os dados.' }))
        })
      })
    },
  }
}
