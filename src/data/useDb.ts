import { useEffect, useState } from 'react'
import type { AppData } from '../types'
import { loadDb, subscribeDb } from './store'

/** Dados carregados (ou `null` enquanto carregam) e a mensagem de erro, se houver. */
type DbState = { db: AppData | null; error: string | null }

/** Hook que carrega os dados e volta a carregá-los sempre que mudam, para o ecrã estar sempre atualizado. */
export function useDb(): DbState {
  const [state, setState] = useState<DbState>({ db: null, error: null })

  useEffect(() => {
    // Evita atualizar o estado depois de o componente ser desmontado.
    let active = true
    const load = () => {
      loadDb()
        .then((db) => {
          if (active) setState({ db, error: null })
        })
        .catch((err: unknown) => {
          // Em caso de erro mantém os dados anteriores e mostra só a mensagem.
          if (active) setState((previous) => ({ ...previous, error: err instanceof Error ? err.message : String(err) }))
        })
    }
    load()
    // Volta a carregar sempre que os dados mudam (neste ou noutro separador).
    const unsubscribe = subscribeDb(load)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return state
}
