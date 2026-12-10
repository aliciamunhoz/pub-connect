import { createContext } from 'react'
import type { Role, User } from '../types'

/** `loading` enquanto a sessão guardada é verificada ao abrir a app. */
export type SessionStatus = 'loading' | 'authenticated' | 'anonymous'

/** O que `useSession()` devolve: utilizador atual, perfil, estado e ações de login/logout. */
export type SessionApi = {
  user: User | null
  // Atalho para `user.role`; `null` sem sessão.
  role: Role | null
  status: SessionStatus
  // `role` obriga a conta a ter esse perfil.
  login: (email: string, role?: Role) => Promise<User>
  logout: () => void
}

/** Chave do `localStorage` onde a sessão é guardada. */
export const SESSION_KEY = 'upb-connect:session'

/** Contexto da sessão. Use `useSession()` para aceder. */
export const SessionContext = createContext<SessionApi | null>(null)
