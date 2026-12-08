import type { AppData } from '../types'

export const DB_KEY = 'upb-connect:db:v5'

const LEGACY_KEYS = ['upb-connect:db', 'upb-connect:db:v2', 'upb-connect:db:v3', 'upb-connect:db:v4']

const SEED_URL = '/data.json'

const DB_CHANGE_EVENT = 'upb-connect:db-change'

let pendingSeed: Promise<AppData> | null = null

async function fetchSeed(): Promise<AppData> {
  const response = await fetch(SEED_URL, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error(`Não foi possível carregar ${SEED_URL} (${response.status})`)
  }
  return (await response.json()) as AppData
}

function readStored(): AppData | null {
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key))
  const raw = localStorage.getItem(DB_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AppData
  } catch {
    localStorage.removeItem(DB_KEY)
    return null
  }
}

function seed(): Promise<AppData> {
  pendingSeed ??= fetchSeed()
    .then((db) => {
      saveDb(db)
      return db
    })
    .finally(() => {
      pendingSeed = null
    })
  return pendingSeed
}

export async function loadDb(): Promise<AppData> {
  return readStored() ?? seed()
}

export function saveDb(db: AppData): void {
  localStorage.setItem(DB_KEY, JSON.stringify(db))
  window.dispatchEvent(new Event(DB_CHANGE_EVENT))
}

export function subscribeDb(listener: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === DB_KEY || event.key === null) listener()
  }
  window.addEventListener(DB_CHANGE_EVENT, listener)
  window.addEventListener('storage', handleStorage)
  return () => {
    window.removeEventListener(DB_CHANGE_EVENT, listener)
    window.removeEventListener('storage', handleStorage)
  }
}

export async function resetDb(): Promise<AppData> {
  localStorage.removeItem(DB_KEY)
  return seed()
}
