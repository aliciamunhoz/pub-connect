import type { LinkTarget, Role } from './types'

export type PageRoute = {
  path: string
  title: string
  screen: string
}

export const PUBLIC_ROUTES = {
  login: '/entrar',
  recoverPassword: '/recuperar-palavra-passe',
  styleGuide: '/guia',
} as const

export const ROLE_ROUTES: Record<Role, PageRoute[]> = {
  estudante: [
    { path: '', title: 'Página inicial', screen: 'EST-01' },
    { path: 'agenda', title: 'Agenda Académica', screen: 'EST-02' },
    { path: 'eventos/:eventId', title: 'Detalhe do evento', screen: 'EST-03' },
    { path: 'participacoes', title: 'As Minhas Participações', screen: 'EST-05' },
    { path: 'participacoes/:registrationId/certificado', title: 'Certificado de participação', screen: 'EST-06' },
    { path: 'grupos', title: 'Grupos e Comunidades', screen: 'EST-07' },
    { path: 'grupos/:groupId', title: 'Detalhe do grupo', screen: 'EST-08' },
    { path: 'mapa', title: 'Mapa do Campus', screen: 'EST-09' },
    { path: 'oportunidades', title: 'Oportunidades', screen: 'EST-10' },
    { path: 'oportunidades/:opportunityId', title: 'Detalhe da oportunidade', screen: 'EST-11' },
    { path: 'notificacoes', title: 'Notificações', screen: 'EST-12' },
    { path: 'perfil', title: 'Perfil e interesses', screen: 'EST-13' },
  ],
  organizador: [
    { path: '', title: 'Página inicial', screen: 'ORG-01' },
    { path: 'agenda', title: 'Agenda Académica', screen: 'ORG-02' },
    { path: 'agenda/:eventId', title: 'Detalhe do evento', screen: 'ORG-03' },
    { path: 'eventos', title: 'Os Meus Eventos', screen: 'ORG-04' },
    { path: 'eventos/novo', title: 'Criar evento', screen: 'ORG-05' },
    { path: 'eventos/:eventId/editar', title: 'Editar evento publicado', screen: 'ORG-14' },
    { path: 'eventos/:eventId/participantes', title: 'Gerir participantes', screen: 'ORG-07' },
    { path: 'eventos/:eventId/certificados', title: 'Emitir certificados', screen: 'ORG-07B' },
    { path: 'grupos', title: 'Grupos e Comunidades', screen: 'ORG-08' },
    { path: 'grupos/novo', title: 'Criar grupo de estudo', screen: 'ORG-08A' },
    { path: 'grupos/:groupId', title: 'Detalhe do grupo', screen: 'ORG-08' },
    { path: 'grupos/:groupId/gerir', title: 'Gerir grupo', screen: 'ORG-08' },
    { path: 'grupos/:groupId/editar', title: 'Editar grupo e definições', screen: 'ORG-08b' },
    { path: 'grupos/:groupId/eventos/novo', title: 'Criar evento do núcleo', screen: 'ORG-13' },
    { path: 'grupos/:groupId/eventos/:eventId/inscritos', title: 'Inscritos do evento', screen: 'ORG-15' },
    { path: 'oportunidades', title: 'Oportunidades', screen: 'ORG-09' },
    { path: 'oportunidades/:opportunityId', title: 'Detalhe da oportunidade', screen: 'ORG-09' },
    { path: 'mapa', title: 'Mapa do Campus', screen: 'ORG-10' },
    { path: 'notificacoes', title: 'Notificações', screen: 'ORG-11' },
    { path: 'notificacoes/nova', title: 'Nova notificação', screen: 'ORG-18' },
    { path: 'perfil', title: 'Editar o meu perfil', screen: 'ORG-16' },
  ],
  admin: [
    { path: '', title: 'Página inicial', screen: 'ADM-01' },
    { path: 'utilizadores', title: 'Gestão de utilizadores', screen: 'ADM-02' },
    { path: 'utilizadores/novo', title: 'Novo utilizador', screen: 'ADM-03' },
    { path: 'utilizadores/pedidos', title: 'Pedidos de permissão', screen: 'ADM-17' },
    { path: 'utilizadores/:userId/editar', title: 'Editar utilizador', screen: 'ADM-15' },
    { path: 'eventos', title: 'Eventos', screen: 'ADM-04' },
    { path: 'eventos/novo', title: 'Criar evento', screen: 'ADM-13' },
    { path: 'eventos/:eventId', title: 'Detalhe do evento', screen: 'ADM-05' },
    { path: 'eventos/:eventId/editar', title: 'Editar evento', screen: 'ADM-22' },
    { path: 'eventos/:eventId/participantes', title: 'Participantes do evento', screen: 'ADM-19' },
    { path: 'grupos', title: 'Grupos e Comunidades', screen: 'ADM-06' },
    { path: 'grupos/novo', title: 'Novo grupo', screen: 'ADM-21' },
    { path: 'grupos/:groupId/editar', title: 'Editar grupo', screen: 'ADM-29' },
    { path: 'mapa', title: 'Mapa do Campus', screen: 'ADM-12' },
    { path: 'mapa/locais/novo', title: 'Adicionar local', screen: 'ADM-12A' },
    { path: 'mapa/locais/:locationId/editar', title: 'Editar local', screen: 'ADM-12A' },
    { path: 'oportunidades', title: 'Oportunidades', screen: 'ADM-07' },
    { path: 'oportunidades/nova', title: 'Publicar oportunidade', screen: 'ADM-08' },
    { path: 'oportunidades/:opportunityId/editar', title: 'Editar oportunidade', screen: 'ADM-24' },
    { path: 'notificacoes', title: 'Notificações enviadas', screen: 'ADM-09' },
    { path: 'notificacoes/nova', title: 'Nova notificação', screen: 'ADM-10' },
    { path: 'perfil', title: 'Editar o meu perfil', screen: 'ADM-16' },
  ],
}

const LINK_SEGMENTS: Record<LinkTarget['type'], (role: Role, id: string) => string> = {
  event: (role, id) => (role === 'organizador' ? `agenda/${id}` : `eventos/${id}`),
  group: (role, id) => (role === 'admin' ? `grupos/${id}/editar` : `grupos/${id}`),
  opportunity: (role, id) => (role === 'admin' ? `oportunidades/${id}/editar` : `oportunidades/${id}`),
  location: (_role, id) => `mapa?local=${id}`,
}

const ROLE_BASE: Record<Role, string> = {
  estudante: '/estudante',
  organizador: '/organizador',
  admin: '/admin',
}

export function linkTargetPath(role: Role, link: LinkTarget): string {
  return `${ROLE_BASE[role]}/${LINK_SEGMENTS[link.type](role, encodeURIComponent(link.id))}`
}

export function studentEventPath(eventId: string): string {
  return `${ROLE_BASE.estudante}/eventos/${encodeURIComponent(eventId)}`
}

export function studentGroupPath(groupId: string): string {
  return `${ROLE_BASE.estudante}/grupos/${encodeURIComponent(groupId)}`
}

export function studentOpportunityPath(opportunityId: string): string {
  return `${ROLE_BASE.estudante}/oportunidades/${encodeURIComponent(opportunityId)}`
}

export function organizerEventPath(eventId: string): string {
  return `${ROLE_BASE.organizador}/agenda/${encodeURIComponent(eventId)}`
}

export function organizerManagePath(eventId: string, section: 'participantes' | 'editar' | 'certificados'): string {
  return `${ROLE_BASE.organizador}/eventos/${encodeURIComponent(eventId)}/${section}`
}

export function organizerGroupPath(groupId: string, section?: 'gerir' | 'editar'): string {
  const base = `${ROLE_BASE.organizador}/grupos/${encodeURIComponent(groupId)}`
  return section ? `${base}/${section}` : base
}

export function organizerGroupEventPath(groupId: string, eventId: string): string {
  return `${ROLE_BASE.organizador}/grupos/${encodeURIComponent(groupId)}/eventos/${encodeURIComponent(eventId)}/inscritos`
}

export function rolePath(role: Role, path = ''): string {
  return path ? `${ROLE_BASE[role]}/${path}` : ROLE_BASE[role]
}
