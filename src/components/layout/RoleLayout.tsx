import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../../context/useToast'
import { loadDb } from '../../data/store'
import type { Language, Role, User } from '../../types'
import AppShell from './AppShell'
import { ROLE_HOME } from './nav'

const DEMO_USER: Record<Role, string> = {
  estudante: 'u-estudante',
  organizador: 'u-organizador',
  admin: 'u-admin',
}

function RoleLayout({ role }: { role: Role }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [user, setUser] = useState<User | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [language, setLanguage] = useState<Language>('pt')

  useEffect(() => {
    let active = true
    loadDb().then((db) => {
      if (!active) return
      const current = db.users.find((item) => item.id === DEMO_USER[role]) ?? null
      setUser(current)
      setUnreadCount(db.notifications.filter((item) => item.userId === DEMO_USER[role] && !item.read).length)
      if (current?.language) setLanguage(current.language)
    })
    return () => {
      active = false
    }
  }, [role])

  if (!user) return <p className="db-status">A carregar…</p>

  return (
    <AppShell
      role={role}
      user={user}
      unreadCount={unreadCount}
      language={language}
      onLanguageChange={setLanguage}
      onSearch={(query) => toast.info(query ? `Pesquisar: “${query}”` : 'Escreve algo para pesquisar')}
      onNotificationsClick={() => navigate(`${ROLE_HOME[role]}/notificacoes`)}
      onLogout={() => navigate('/')}
    />
  )
}

export default RoleLayout
