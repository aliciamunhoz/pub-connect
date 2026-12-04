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
import AdminCreateUserPage from './pages/admin/CreateUserPage'
import AdminEditUserPage from './pages/admin/EditUserPage'
import AdminGroupsPage from './pages/admin/GroupsPage'
import AdminOpportunitiesPage from './pages/admin/OpportunitiesPage'
import AdminCreateOpportunityPage from './pages/admin/CreateOpportunityPage'
import AdminNotificationsPage from './pages/admin/NotificationsPage'
import AdminCreateNotificationPage from './pages/admin/CreateNotificationPage'
import AdminCampusMapPage from './pages/admin/CampusMapPage'
import AdminCreateLocationPage from './pages/admin/CreateLocationPage'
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

const roles = Object.keys(ROLE_ROUTES) as Role[]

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
  'admin:utilizadores': <AdminUsersPage />,
  'admin:eventos': <AdminEventsPage />,
  'admin:eventos/:eventId': <AdminEventDetailPage />,
  'admin:utilizadores/novo': <AdminCreateUserPage />,
  'admin:utilizadores/:userId/editar': <AdminEditUserPage />,
  'admin:grupos': <AdminGroupsPage />,
  'admin:oportunidades': <AdminOpportunitiesPage />,
  'admin:oportunidades/nova': <AdminCreateOpportunityPage />,
  'admin:notificacoes': <AdminNotificationsPage />,
  'admin:notificacoes/nova': <AdminCreateNotificationPage />,
  'admin:mapa': <AdminCampusMapPage />,
  'admin:mapa/locais/novo': <AdminCreateLocationPage />,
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
  'organizador:grupos/:groupId/gerir': <OrganizerManageGroupPage />,
  'organizador:grupos/:groupId/editar': <OrganizerEditGroupPage />,
  'organizador:grupos/:groupId/eventos/novo': <OrganizerCreateGroupEventPage />,
  'organizador:grupos/:groupId/eventos/:eventId/inscritos': <OrganizerEventRegistrantsPage />,
}

function StyleGuidePage() {
  const [eventCount, setEventCount] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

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
        {error ?? (eventCount === null ? 'A carregar dados…' : `${eventCount} eventos carregados`)}
      </p>
      <StyleGuide />
    </>
  )
}

function LegacyStudentEventRedirect() {
  const { eventId = '' } = useParams()
  return <Navigate to={studentEventPath(eventId)} replace />
}

function UnknownRoute() {
  const { user, status } = useSession()
  if (status === 'loading') return <p className="db-status">A carregar sessão…</p>
  if (!user) return <NotFoundPage standalone />
  return (
    <RoleLayout role={user.role}>
      <NotFoundPage />
    </RoleLayout>
  )
}

function AppRoutes() {
  const { pathname } = useLocation()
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
