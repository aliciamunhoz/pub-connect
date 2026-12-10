import { useContext } from 'react'
import { SessionContext } from './sessionContext'

/** Dá acesso à sessão atual. Tem de ser usado dentro do `SessionProvider`. */
export function useSession() {
  const context = useContext(SessionContext)
  // Sem provider, falha cedo com uma mensagem clara em vez de um erro difícil de perceber.
  if (!context) throw new Error('useSession tem de ser usado dentro de <SessionProvider>')
  return context
}
