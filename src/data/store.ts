import type { AppData } from '../types'
import { t } from '../i18n/translate'

/**
 * Chave do `localStorage` com os dados (modo sem servidor). Muda de versão quando o seed muda de forma incompatível.
 */
export const DB_KEY = 'upb-connect:db:v9'

/** Chaves de versões antigas, apagadas ao arrancar para não ocupar espaço. */
const LEGACY_KEYS = [
  'upb-connect:db',
  'upb-connect:db:v2',
  'upb-connect:db:v3',
  'upb-connect:db:v4',
  'upb-connect:db:v5',
  'upb-connect:db:v6',
  'upb-connect:db:v7',
  // v8: antes das correções aos locais, grupos e eventos de exemplo (dez. 2026).
  'upb-connect:db:v8',
]

/** JSON de demonstração servido pelo Vite a partir de `public/`. */
const SEED_URL = '/data.json'

/** Endpoint do plugin `server/jsonDb.ts` (só existe em `npm run dev`). */
const API_URL = '/api/db'

/** Evento disparado na janela sempre que os dados mudam. */
const DB_CHANGE_EVENT = 'upb-connect:db-change'

/** Canal usado para avisar os outros separadores de que os dados mudaram. */
const DB_CHANNEL = 'upb-connect:db'

/** Onde os dados estão guardados: no ficheiro do servidor de dev ou no `localStorage`. */
type Backend = 'file' | 'local'

/** Decidido no primeiro carregamento: `file` se `/api/db` responder, senão `local`. */
let backend: Backend | null = null

/** Cópia em memória dos dados, para não voltar a pedir ao servidor em cada ecrã. */
let cache: AppData | null = null

/** Carregamento em curso, partilhado para que pedidos simultâneos façam um só fetch. */
let pendingLoad: Promise<AppData> | null = null

/** Fila de gravações no ficheiro, para que cheguem ao servidor pela ordem em que foram feitas. */
let writes: Promise<void> = Promise.resolve()

/**
 * `null` em browsers sem `BroadcastChannel`; aí a sincronização entre separadores fica só pelo evento `storage`.
 */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(DB_CHANNEL)

/** Avisa os componentes deste separador de que os dados mudaram. */
function notify(): void {
  window.dispatchEvent(new Event(DB_CHANGE_EVENT))
}

/** Outro separador gravou: descarta a cache para a próxima leitura ir buscar a versão nova. */
channel?.addEventListener('message', () => {
  cache = null
  notify()
})

/** Lê o JSON de demonstração. */
async function fetchSeed(): Promise<AppData> {
  const response = await fetch(SEED_URL, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error(t('dados.erroCarregar', { url: SEED_URL, status: response.status }))
  }
  return (await response.json()) as AppData
}

/**
 * Distingue uma resposta da API de dados do `index.html` que o Vite devolve para rotas desconhecidas (ex.: em `npm run preview`).
 */
function isJson(response: Response): boolean {
  return response.ok && (response.headers.get('content-type') ?? '').includes('application/json')
}

/** Tenta ler os dados do servidor de dev; `null` se a API não existir. */
async function fetchFromFile(): Promise<AppData | null> {
  try {
    const response = await fetch(API_URL, { cache: 'no-store' })
    return isJson(response) ? ((await response.json()) as AppData) : null
  } catch {
    return null
  }
}

/** Lê os dados do `localStorage`; apaga-os se estiverem corrompidos. */
function readStored(): AppData | null {
  const raw = localStorage.getItem(DB_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AppData
  } catch {
    localStorage.removeItem(DB_KEY)
    return null
  }
}

/** Copia o seed para o `localStorage`. */
async function seedLocal(): Promise<AppData> {
  const db = await fetchSeed()
  localStorage.setItem(DB_KEY, JSON.stringify(db))
  return db
}

/**
 * Carrega os dados da fonte certa: primeiro tenta o ficheiro e, se não houver servidor, usa o `localStorage` (criado a partir do seed).
 */
async function fetchCurrent(): Promise<AppData> {
  // Limpa dados de versões anteriores que tenham ficado no browser.
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key))
  // Ainda não se sabe qual é a fonte, ou já se sabe que é o ficheiro: tenta a API.
  if (backend !== 'local') {
    const db = await fetchFromFile()
    if (db) {
      backend = 'file'
      // Com o ficheiro a funcionar, a cópia antiga do localStorage deixa de ser usada.
      localStorage.removeItem(DB_KEY)
      return db
    }
    // A API respondia antes e agora falhou: é um erro real, não falta de servidor.
    if (backend === 'file') throw new Error(t('dados.erroLer'))
    backend = 'local'
  }
  // Sem servidor (ex.: `npm run preview`), os dados vivem no localStorage.
  return readStored() ?? seedLocal()
}

/** Envia os dados completos para o servidor de dev. */
async function writeToFile(body: string): Promise<void> {
  const response = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!response.ok) throw new Error(t('dados.erroGuardar', { status: response.status }))
}

/** Devolve uma cópia dos dados. É uma cópia para que as alterações só tenham efeito depois de `saveDb`. */
export async function loadDb(): Promise<AppData> {
  if (!cache) {
    // Se já houver um carregamento em curso, todos esperam pelo mesmo.
    pendingLoad ??= fetchCurrent()
      .then((db) => {
        cache = db
        return db
      })
      .finally(() => {
        pendingLoad = null
      })
    await pendingLoad
  }
  return structuredClone(cache as AppData)
}

/**
 * Grava os dados: atualiza a cache e o ecrã de imediato e depois persiste no ficheiro ou no `localStorage`.
 * Se a gravação no ficheiro falhar, a cache é descartada e o ecrã volta a mostrar o que está guardado.
 */
export function saveDb(db: AppData): void {
  const body = JSON.stringify(db)
  // A cache guarda uma cópia, para alterações posteriores ao objeto `db` não a afetarem.
  cache = JSON.parse(body) as AppData
  notify()
  if (backend !== 'file') {
    localStorage.setItem(DB_KEY, body)
    return
  }
  // As gravações encadeiam-se, para chegarem ao servidor pela ordem em que foram feitas.
  writes = writes
    .then(() => writeToFile(body))
    // Só depois de gravado é que os outros separadores são avisados.
    .then(() => channel?.postMessage('change'))
    .catch((err: unknown) => {
      console.error(err)
      // Falhou: descarta a cache para o ecrã voltar a mostrar o que está realmente guardado.
      cache = null
      notify()
    })
}

/** Chama `listener` sempre que os dados mudam, neste ou noutro separador. Devolve a função para cancelar. */
export function subscribeDb(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    // O evento `storage` só dispara noutros separadores; `key` a `null` significa `localStorage.clear()`.
    if (event.key === DB_KEY || event.key === null) {
      cache = null
      listener()
    }
  }
  window.addEventListener(DB_CHANGE_EVENT, listener)
  window.addEventListener('storage', handleStorage)
  return () => {
    window.removeEventListener(DB_CHANGE_EVENT, listener)
    window.removeEventListener('storage', handleStorage)
  }
}

/** Repõe os dados de demonstração, apagando todas as alterações. */
export async function resetDb(): Promise<AppData> {
  // Garante que já se sabe qual é a fonte dos dados.
  if (!backend) await loadDb()
  let db: AppData
  if (backend === 'file') {
    // Espera pelas gravações pendentes, para não sobreporem os dados repostos.
    await writes
    const response = await fetch(`${API_URL}/reset`, { method: 'POST' })
    if (!isJson(response)) throw new Error(t('dados.erroRepor', { status: response.status }))
    db = (await response.json()) as AppData
    channel?.postMessage('change')
  } else {
    localStorage.removeItem(DB_KEY)
    db = await seedLocal()
  }
  cache = db
  notify()
  return structuredClone(db)
}
