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

/** Motivo de um login recusado, para o ecrã mostrar a mensagem no idioma certo. */
export type LoginErrorCode = 'email-vazio' | 'sem-conta' | 'conta-inativa' | 'perfil-errado'

/** Erro de login: a mensagem fica em português (para quem só a mostra) e o `code` permite traduzi-la. */
export class LoginError extends Error {
  code: LoginErrorCode
  // Perfil pedido, para a mensagem de `perfil-errado`.
  role?: Role

  constructor(code: LoginErrorCode, message: string, role?: Role) {
    super(message)
    this.name = 'LoginError'
    this.code = code
    this.role = role
  }
}

/** Chave do `localStorage` onde a sessão é guardada. */
export const SESSION_KEY = 'upb-connect:session'

/** Contexto da sessão. Use `useSession()` para aceder. */
export const SessionContext = createContext<SessionApi | null>(null)
