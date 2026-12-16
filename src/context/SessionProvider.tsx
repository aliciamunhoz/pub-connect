import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ROLE_LABELS } from '../components/ui/status'
import { loadDb } from '../data/store'
import type { Role, User } from '../types'
import { LoginError, SESSION_KEY, SessionContext } from './sessionContext'
import type { SessionApi, SessionStatus } from './sessionContext'

/** Sessão guardada no `localStorage`: só o id do utilizador e quando entrou. */
type StoredSession = { userId: string; startedAt: string }

/** Lê o id do utilizador da sessão guardada; ignora valores corrompidos. */
function readStoredUserId(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed: Partial<StoredSession> = JSON.parse(raw)
    return typeof parsed.userId === 'string' ? parsed.userId : null
  } catch {
    return null
  }
}

/** Guarda a sessão depois de um login com sucesso. */
function writeStoredSession(userId: string) {
  const session: StoredSession = { userId, startedAt: new Date().toISOString() }
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    return
  }
}

/** Apaga a sessão ao terminar sessão. */
function clearStoredSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    return
  }
}

/**
 * Gere a sessão: restaura-a ao abrir a app, faz login e logout e acompanha mudanças feitas noutros separadores.
 * O login é simulado: procura o email nos utilizadores e não valida a palavra-passe.
 */
function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<SessionStatus>('loading')

  useEffect(() => {
    let active = true

    const restore = async () => {
      const userId = readStoredUserId()
      let restored: User | null = null
      if (userId) {
        try {
          const db = await loadDb()
          // Só restaura se a conta ainda existir e estiver ativa.
          restored = db.users.find((item) => item.id === userId && item.status === 'ativo') ?? null
        } catch {
          restored = null
        }
        // Sessão inválida (conta apagada ou desativada): limpa-a.
        if (!restored) clearStoredSession()
      }
      // O componente foi desmontado entretanto: não atualiza o estado.
      if (!active) return
      setUser(restored)
      setStatus(restored ? 'authenticated' : 'anonymous')
    }

    const handleStorage = (event: StorageEvent) => {
      // Login ou logout noutro separador: atualiza este também.
      if (event.key === SESSION_KEY) restore()
    }

    restore()
    window.addEventListener('storage', handleStorage)
    return () => {
      active = false
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const login = useCallback(async (email: string, role?: Role) => {
    const normalized = email.trim().toLowerCase()
    if (!normalized) throw new LoginError('email-vazio', 'Indica o teu email institucional.')
    const db = await loadDb()
    // Login simulado: basta o email existir; a palavra-passe não é verificada (SSO fica para o back-end).
    const found = db.users.find((item) => item.email.toLowerCase() === normalized)
    if (!found) throw new LoginError('sem-conta', 'Não existe nenhuma conta com este email.')
    if (found.status !== 'ativo') {
      throw new LoginError('conta-inativa', 'Esta conta não está ativa. Contacta os Serviços Académicos.')
    }
    // Quando o login é feito para um perfil específico, a conta tem de ter esse perfil.
    if (role && found.role !== role) {
      throw new LoginError('perfil-errado', `Esta conta não tem o perfil ${ROLE_LABELS[role]}.`, role)
    }
    writeStoredSession(found.id)
    setUser(found)
    setStatus('authenticated')
    return found
  }, [])

  const logout = useCallback(() => {
    clearStoredSession()
    setUser(null)
    setStatus('anonymous')
  }, [])

  const api = useMemo<SessionApi>(
    () => ({ user, role: user?.role ?? null, status, login, logout }),
    [user, status, login, logout],
  )

  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>
}

export default SessionProvider
