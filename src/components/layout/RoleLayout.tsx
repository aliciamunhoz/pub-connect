import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { atualizarIdioma } from '../../data/estudante'
import { useDb } from '../../data/useDb'
import { PUBLIC_ROUTES } from '../../routeTable'
import type { Language, Role } from '../../types'
import AppShell from './AppShell'
import { ROLE_HOME } from './nav'

/**
 * Protege as rotas de um perfil: sem sessão manda para o login; com outro perfil manda para a página inicial desse perfil.
 */
function RoleLayout({ role, children }: { role: Role; children?: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user, status, logout } = useSession()
  const { db } = useDb()
  const userId = user?.id
  // Contagem para o sino da barra superior.
  const unreadCount = db?.notifications.filter((item) => item.userId === userId && !item.read).length ?? 0
  // Lê o idioma dos dados atuais, e não da sessão, para refletir logo a mudança.
  const liveUser = db?.users.find((item) => item.id === userId)
  const language: Language = liveUser?.language ?? 'pt'

  if (status === 'loading') return <p className="db-status">A carregar sessão…</p>
  // Sem sessão vai para o login e guarda a página pedida, para voltar a ela depois.
  if (!user) return <Navigate to={PUBLIC_ROUTES.login} replace state={{ from: location.pathname }} />
  // Um perfil a abrir a área de outro é levado para a sua página inicial.
  if (user.role !== role) return <Navigate to={ROLE_HOME[user.role]} replace />

  return (
    <AppShell
      role={role}
      user={liveUser ?? user}
      unreadCount={unreadCount}
      language={language}
      onLanguageChange={(next) => {
        atualizarIdioma(user.id, next).catch(() => toast.info('Não foi possível mudar o idioma.'))
      }}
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
