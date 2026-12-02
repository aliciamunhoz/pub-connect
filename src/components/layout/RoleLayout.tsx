import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { loadDb } from '../../data/store'
import type { Language, Role } from '../../types'
import AppShell from './AppShell'
import { ROLE_HOME } from './nav'

function RoleLayout({ role }: { role: Role }) {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user, status, logout } = useSession()
  const [unreadCount, setUnreadCount] = useState(0)
  const [language, setLanguage] = useState<Language>('pt')
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let active = true
    loadDb().then((db) => {
      if (!active) return
      setUnreadCount(db.notifications.filter((item) => item.userId === userId && !item.read).length)
      const current = db.users.find((item) => item.id === userId)
      if (current?.language) setLanguage(current.language)
    })
    return () => {
      active = false
    }
  }, [userId])

  if (status === 'loading') return <p className="db-status">A carregar sessão…</p>
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  if (user.role !== role) return <Navigate to={ROLE_HOME[user.role]} replace />

  return (
    <AppShell
      role={role}
      user={user}
      unreadCount={unreadCount}
      language={language}
      onLanguageChange={setLanguage}
      onSearch={(query) => toast.info(query ? `Pesquisar: “${query}”` : 'Escreve algo para pesquisar')}
      onNotificationsClick={() => navigate(`${ROLE_HOME[role]}/notificacoes`)}
      onLogout={() => {
        logout()
        toast.info('Sessão terminada')
        navigate('/entrar', { replace: true })
      }}
    />
  )
}

export default RoleLayout
