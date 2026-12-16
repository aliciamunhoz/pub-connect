import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../../context/useSession'
import { useLanguage } from '../../context/useLanguage'
import { useToast } from '../../context/useToast'
import { useDb } from '../../data/useDb'
import { PUBLIC_ROUTES } from '../../routeTable'
import type { Role } from '../../types'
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
  const { language, setLanguage, t } = useLanguage()
  const userId = user?.id
  // Contagem para o sino da barra superior.
  const unreadCount = db?.notifications.filter((item) => item.userId === userId && !item.read).length ?? 0
  // Lê o utilizador dos dados atuais, e não da sessão, para refletir logo mudanças de nome ou perfil.
  const liveUser = db?.users.find((item) => item.id === userId)

  if (status === 'loading') return <p className="db-status">{t('layout.aCarregarSessao')}</p>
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
        // O idioma vem do `LanguageProvider`, que o grava no utilizador.
        setLanguage(next).catch(() => toast.info(t('layout.erroIdioma')))
      }}
      onSearch={(query) => toast.info(query ? t('layout.pesquisar', { query }) : t('layout.pesquisaVazia'))}
      onNotificationsClick={() => navigate(`${ROLE_HOME[role]}/notificacoes`)}
      onLogout={() => {
        logout()
        toast.info(t('layout.sessaoTerminada'))
        navigate(PUBLIC_ROUTES.login, { replace: true })
      }}
    >
      {children}
    </AppShell>
  )
}

export default RoleLayout
