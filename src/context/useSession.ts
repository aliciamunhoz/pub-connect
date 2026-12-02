import { useContext } from 'react'
import { SessionContext } from './sessionContext'

export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession tem de ser usado dentro de <SessionProvider>')
  return context
}
