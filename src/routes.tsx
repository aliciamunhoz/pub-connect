import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import RoleLayout from './components/layout/RoleLayout'
import { ROLE_HOME } from './components/layout/nav'
import { useSession } from './context/useSession'
import { loadDb } from './data/store'
import EmptyPage from './pages/EmptyPage'
import NotFoundPage from './pages/NotFoundPage'
import StyleGuide from './pages/StyleGuide'
import LoginPage from './pages/auth/LoginPage'
import RecoverPasswordPage from './pages/auth/RecoverPasswordPage'
import AdminHomePage from './pages/admin/HomePage'
import AdminUsersPage from './pages/admin/UsersPage'
import AdminEventsPage from './pages/admin/EventsPage'
import AdminEventDetailPage from './pages/admin/EventDetailPage'
import AdminCreateEventPage from './pages/admin/CreateEventPage'
import AdminEditEventPage from './pages/admin/EditEventPage'
import AdminCreateGroupPage from './pages/admin/CreateGroupPage'
import AdminEditGroupPage from './pages/admin/EditGroupPage'
import AdminPermissionRequestsPage from './pages/admin/PermissionRequestsPage'
import AdminProfilePage from './pages/admin/ProfilePage'
import OrganizerProfilePage from './pages/organizador/ProfilePage'
import OrganizerCreateNotificationPage from './pages/organizador/CreateNotificationPage'
import AdminEventParticipantsPage from './pages/admin/EventParticipantsPage'
import AdminCreateUserPage from './pages/admin/CreateUserPage'
import AdminEditUserPage from './pages/admin/EditUserPage'
import AdminGroupsPage from './pages/admin/GroupsPage'
import AdminOpportunitiesPage from './pages/admin/OpportunitiesPage'
import AdminCreateOpportunityPage from './pages/admin/CreateOpportunityPage'
import AdminEditOpportunityPage from './pages/admin/EditOpportunityPage'
import AdminNotificationsPage from './pages/admin/NotificationsPage'
import AdminCreateNotificationPage from './pages/admin/CreateNotificationPage'
import AdminCampusMapPage from './pages/admin/CampusMapPage'
import AdminCreateLocationPage from './pages/admin/CreateLocationPage'
import AdminEditLocationPage from './pages/admin/EditLocationPage'
import OrganizerAgendaPage from './pages/organizador/AgendaPage'
import OrganizerEventPage from './pages/organizador/EventDetailPage'
import OrganizerHomePage from './pages/organizador/HomePage'
import OrganizerCreateEventPage from './pages/organizador/CreateEventPage'
import OrganizerCreateGroupPage from './pages/organizador/CreateGroupPage'
import OrganizerEditGroupPage from './pages/organizador/EditGroupPage'
import OrganizerCreateGroupEventPage from './pages/organizador/CreateGroupEventPage'
import OrganizerEditEventPage from './pages/organizador/EditEventPage'
import OrganizerEventRegistrantsPage from './pages/organizador/EventRegistrantsPage'
import OrganizerManageGroupPage from './pages/organizador/ManageGroupPage'
import OrganizerMyEventsPage from './pages/organizador/MyEventsPage'
import OrganizerIssueCertificatesPage from './pages/organizador/IssueCertificatesPage'
import OrganizerParticipantsPage from './pages/organizador/ParticipantsPage'
import StudentAgendaPage from './pages/estudante/AgendaPage'
import StudentCampusMapPage from './pages/estudante/CampusMapPage'
import StudentCertificatePage from './pages/estudante/CertificatePage'
import StudentEventPage from './pages/estudante/EventDetailPage'
import StudentGroupDetailPage from './pages/estudante/GroupDetailPage'
import StudentGroupsPage from './pages/estudante/GroupsPage'
import StudentHomePage from './pages/estudante/HomePage'
import StudentNotificationsPage from './pages/estudante/NotificationsPage'
import StudentOpportunitiesPage from './pages/estudante/OpportunitiesPage'
import StudentOpportunityPage from './pages/estudante/OpportunityDetailPage'
import StudentParticipationsPage from './pages/estudante/ParticipationsPage'
import StudentProfilePage from './pages/estudante/ProfilePage'
import { PUBLIC_ROUTES, ROLE_ROUTES, studentEventPath } from './routeTable'
import type { Role } from './types'
import { t } from './i18n/translate'

// Perfis com rotas definidas em ROLE_ROUTES.
const roles = Object.keys(ROLE_ROUTES) as Role[]

/** Componente de cada ecrã, indexado por `perfil:caminho`. Um ecrã sem entrada aqui mostra a `EmptyPage`. */
const PAGES: Partial<Record<`${Role}:${string}`, ReactElement>> = {
  'estudante:': <StudentHomePage />,
  'estudante:agenda': <StudentAgendaPage />,
  'estudante:eventos/:eventId': <StudentEventPage />,
  'estudante:participacoes': <StudentParticipationsPage />,
  'estudante:participacoes/:registrationId/certificado': <StudentCertificatePage />,
  'estudante:grupos': <StudentGroupsPage />,
  'estudante:grupos/:groupId': <StudentGroupDetailPage />,
  'estudante:mapa': <StudentCampusMapPage />,
  'estudante:oportunidades': <StudentOpportunitiesPage />,
  'estudante:oportunidades/:opportunityId': <StudentOpportunityPage />,
  'estudante:notificacoes': <StudentNotificationsPage />,
  'estudante:perfil': <StudentProfilePage />,
  'admin:': <AdminHomePage />,
  'admin:utilizadores/pedidos': <AdminPermissionRequestsPage />,
  'admin:utilizadores': <AdminUsersPage />,
  'admin:eventos': <AdminEventsPage />,
  'admin:eventos/:eventId': <AdminEventDetailPage />,
  'admin:eventos/novo': <AdminCreateEventPage />,
  'admin:eventos/:eventId/editar': <AdminEditEventPage />,
  'admin:eventos/:eventId/participantes': <AdminEventParticipantsPage />,
  'admin:utilizadores/novo': <AdminCreateUserPage />,
  'admin:utilizadores/:userId/editar': <AdminEditUserPage />,
  'admin:grupos': <AdminGroupsPage />,
  'admin:grupos/novo': <AdminCreateGroupPage />,
  'admin:grupos/:groupId/editar': <AdminEditGroupPage />,
  'admin:oportunidades': <AdminOpportunitiesPage />,
  'admin:oportunidades/nova': <AdminCreateOpportunityPage />,
  'admin:oportunidades/:opportunityId/editar': <AdminEditOpportunityPage />,
  'admin:notificacoes': <AdminNotificationsPage />,
  'admin:notificacoes/nova': <AdminCreateNotificationPage />,
  'admin:perfil': <AdminProfilePage />,
  'admin:mapa': <AdminCampusMapPage />,
  'admin:mapa/locais/novo': <AdminCreateLocationPage />,
  'admin:mapa/locais/:locationId/editar': <AdminEditLocationPage />,
  'organizador:': <OrganizerHomePage />,
  'organizador:agenda': <OrganizerAgendaPage />,
  'organizador:agenda/:eventId': <OrganizerEventPage />,
  'organizador:eventos': <OrganizerMyEventsPage />,
  'organizador:eventos/novo': <OrganizerCreateEventPage />,
  'organizador:eventos/:eventId/editar': <OrganizerEditEventPage />,
  'organizador:eventos/:eventId/participantes': <OrganizerParticipantsPage />,
  'organizador:eventos/:eventId/certificados': <OrganizerIssueCertificatesPage />,
  'organizador:grupos': <StudentGroupsPage />,
  'organizador:grupos/:groupId': <StudentGroupDetailPage />,
  'organizador:grupos/novo': <OrganizerCreateGroupPage />,
  'organizador:oportunidades': <StudentOpportunitiesPage />,
  'organizador:oportunidades/:opportunityId': <StudentOpportunityPage />,
  'organizador:mapa': <StudentCampusMapPage />,
  'organizador:notificacoes': <StudentNotificationsPage />,
  'organizador:perfil': <OrganizerProfilePage />,
  'organizador:notificacoes/nova': <OrganizerCreateNotificationPage />,
  'organizador:grupos/:groupId/gerir': <OrganizerManageGroupPage />,
  'organizador:grupos/:groupId/editar': <OrganizerEditGroupPage />,
  'organizador:grupos/:groupId/eventos/novo': <OrganizerCreateGroupEventPage />,
  'organizador:grupos/:groupId/eventos/:eventId/inscritos': <OrganizerEventRegistrantsPage />,
}

/** Guia de estilos interno, disponível em `/guia` para rever os componentes de UI. */
function StyleGuidePage() {
  const [eventCount, setEventCount] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Mostra quantos eventos foram carregados, para confirmar que a camada de dados funciona.
  useEffect(() => {
    let active = true
    loadDb()
      .then((db) => {
        if (active) setEventCount(db.events.length)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <p className="db-status" data-testid="event-count">
        {error ?? (eventCount === null ? t('dados.aCarregar') : t('dados.eventosCarregados', { count: eventCount }))}
      </p>
      <StyleGuide />
    </>
  )
}

/** Mantém a funcionar links antigos de eventos do estudante, redirecionando para o caminho atual. */
function LegacyStudentEventRedirect() {
  const { eventId = '' } = useParams()
  return <Navigate to={studentEventPath(eventId)} replace />
}

/** Rota desconhecida: mostra a página 404 dentro do layout do perfil ou, sem sessão, em ecrã inteiro. */
function UnknownRoute() {
  const { user, status } = useSession()
  // Enquanto a sessão é verificada ainda não se sabe que layout usar.
  if (status === 'loading') return <p className="db-status">{t('comum.aCarregarSessao')}</p>
  if (!user) return <NotFoundPage standalone />
  return (
    <RoleLayout role={user.role}>
      <NotFoundPage />
    </RoleLayout>
  )
}

/** Monta as rotas públicas e, para cada perfil, as rotas protegidas dentro do `RoleLayout`. */
function AppRoutes() {
  const { pathname } = useLocation()
  // O guia de estilos fica fora das rotas, sem layout nem sessão.
  if (pathname.replace(/\/$/, '') === PUBLIC_ROUTES.styleGuide) return <StyleGuidePage />

  return (
    <Routes>
      <Route path="/" element={<Navigate to={PUBLIC_ROUTES.login} replace />} />
      <Route path={PUBLIC_ROUTES.login} element={<LoginPage />} />
      <Route path={PUBLIC_ROUTES.recoverPassword} element={<RecoverPasswordPage />} />
      {roles.map((role) => (
        <Route key={role} path={ROLE_HOME[role]} element={<RoleLayout role={role} />}>
          {ROLE_ROUTES[role].map(({ path, title, screen }) => {
            const element = PAGES[`${role}:${path}`] ?? <EmptyPage title={title} screen={screen} />
            return path ? (
              <Route key={path} path={path} element={element} />
            ) : (
              <Route key="index" index element={element} />
            )
          })}
          {role === 'estudante' && <Route path="agenda/:eventId" element={<LegacyStudentEventRedirect />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      ))}
      <Route path="*" element={<UnknownRoute />} />
    </Routes>
  )
}

export default AppRoutes
