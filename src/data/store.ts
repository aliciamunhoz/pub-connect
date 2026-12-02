import type { AppData } from '../types'

export const DB_KEY = 'upb-connect:db'

const SEED_URL = '/data.json'

let pendingSeed: Promise<AppData> | null = null

async function fetchSeed(): Promise<AppData> {
  const response = await fetch(SEED_URL, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error(`Não foi possível carregar ${SEED_URL} (${response.status})`)
  }
  return (await response.json()) as AppData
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
}

export async function resetDb(): Promise<AppData> {
  localStorage.removeItem(DB_KEY)
  return seed()
}
