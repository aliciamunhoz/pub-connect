import { useEffect, useState } from 'react'
import type { AppData } from '../types'
import { loadDb, subscribeDb } from './store'

type DbState = { db: AppData | null; error: string | null }

export function useDb(): DbState {
  const [state, setState] = useState<DbState>({ db: null, error: null })

  useEffect(() => {
    let active = true
    const load = () => {
      loadDb()
        .then((db) => {
          if (active) setState({ db, error: null })
        })
        .catch((err: unknown) => {
          if (active) setState((previous) => ({ ...previous, error: err instanceof Error ? err.message : String(err) }))
        })
    }
    load()
    const unsubscribe = subscribeDb(load)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return state
}
