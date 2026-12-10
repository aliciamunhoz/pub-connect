import type { AppData } from '../types'

export const DB_KEY = 'upb-connect:db:v6'

const LEGACY_KEYS = ['upb-connect:db', 'upb-connect:db:v2', 'upb-connect:db:v3', 'upb-connect:db:v4', 'upb-connect:db:v5']

const SEED_URL = '/data.json'

const API_URL = '/api/db'

const DB_CHANGE_EVENT = 'upb-connect:db-change'

const DB_CHANNEL = 'upb-connect:db'

type Backend = 'file' | 'local'

let backend: Backend | null = null

let cache: AppData | null = null

let pendingLoad: Promise<AppData> | null = null

let writes: Promise<void> = Promise.resolve()

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(DB_CHANNEL)

function notify(): void {
  window.dispatchEvent(new Event(DB_CHANGE_EVENT))
}

channel?.addEventListener('message', () => {
  cache = null
  notify()
})

async function fetchSeed(): Promise<AppData> {
  const response = await fetch(SEED_URL, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error(`Não foi possível carregar ${SEED_URL} (${response.status})`)
  }
  return (await response.json()) as AppData
}

function isJson(response: Response): boolean {
  return response.ok && (response.headers.get('content-type') ?? '').includes('application/json')
}

async function fetchFromFile(): Promise<AppData | null> {
  try {
    const response = await fetch(API_URL, { cache: 'no-store' })
    return isJson(response) ? ((await response.json()) as AppData) : null
  } catch {
    return null
  }
}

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

async function seedLocal(): Promise<AppData> {
  const db = await fetchSeed()
  localStorage.setItem(DB_KEY, JSON.stringify(db))
  return db
}

async function fetchCurrent(): Promise<AppData> {
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key))
  if (backend !== 'local') {
    const db = await fetchFromFile()
    if (db) {
      backend = 'file'
      localStorage.removeItem(DB_KEY)
      return db
    }
    if (backend === 'file') throw new Error('Não foi possível ler os dados do servidor.')
    backend = 'local'
  }
  return readStored() ?? seedLocal()
}

async function writeToFile(body: string): Promise<void> {
  const response = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!response.ok) throw new Error(`Não foi possível guardar os dados (${response.status})`)
}

export async function loadDb(): Promise<AppData> {
  if (!cache) {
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

export function saveDb(db: AppData): void {
  const body = JSON.stringify(db)
  cache = JSON.parse(body) as AppData
  notify()
  if (backend !== 'file') {
    localStorage.setItem(DB_KEY, body)
    return
  }
  writes = writes
    .then(() => writeToFile(body))
    .then(() => channel?.postMessage('change'))
    .catch((err: unknown) => {
      console.error(err)
      cache = null
      notify()
    })
}

export function subscribeDb(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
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

export async function resetDb(): Promise<AppData> {
  if (!backend) await loadDb()
  let db: AppData
  if (backend === 'file') {
    await writes
    const response = await fetch(`${API_URL}/reset`, { method: 'POST' })
    if (!isJson(response)) throw new Error(`Não foi possível repor os dados (${response.status})`)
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
