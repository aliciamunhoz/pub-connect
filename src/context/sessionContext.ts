import { createContext } from 'react'
import type { Role, User } from '../types'

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous'

export type SessionApi = {
  user: User | null
  role: Role | null
  status: SessionStatus
  login: (email: string, role?: Role) => Promise<User>
  logout: () => void
}

export const SESSION_KEY = 'upb-connect:session'

export const SessionContext = createContext<SessionApi | null>(null)
