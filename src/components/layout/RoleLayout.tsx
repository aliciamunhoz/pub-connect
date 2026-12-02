import { useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { useDb } from '../../data/useDb'
import { PUBLIC_ROUTES } from '../../routeTable'
import type { Language, Role } from '../../types'
import AppShell from './AppShell'
import { ROLE_HOME } from './nav'

function RoleLayout({ role, children }: { role: Role; children?: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user, status, logout } = useSession()
  const { db } = useDb()
  const [language, setLanguage] = useState<Language | null>(null)
  const userId = user?.id
  const unreadCount = db?.notifications.filter((item) => item.userId === userId && !item.read).length ?? 0
  const storedLanguage = db?.users.find((item) => item.id === userId)?.language ?? 'pt'

  if (status === 'loading') return <p className="db-status">A carregar sessão…</p>
  if (!user) return <Navigate to={PUBLIC_ROUTES.login} replace state={{ from: location.pathname }} />
  if (user.role !== role) return <Navigate to={ROLE_HOME[user.role]} replace />

  return (
    <AppShell
      role={role}
      user={user}
      unreadCount={unreadCount}
      language={language ?? storedLanguage}
      onLanguageChange={setLanguage}
      onSearch={(query) => toast.info(query ? `Pesquisar: “${query}”` : 'Escreve algo para pesquisar')}
      onNotificationsClick={() => navigate(`${ROLE_HOME[role]}/notificacoes`)}
      onLogout={() => {
        logout()
        toast.info('Sessão terminada')
        navigate(PUBLIC_ROUTES.login, { replace: true })
      }}
    >
      {children}
    </AppShell>
  )
}

export default RoleLayout
