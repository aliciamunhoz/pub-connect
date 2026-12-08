import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, RegistrationStatus, User } from '../types'
import type { Participante } from './participantes'

export type SeparadorAdminParticipantes = 'inscritos' | 'por-validar' | 'lista-espera' | 'cancelados'

export const SEPARADORES_ADMIN_PARTICIPANTES: { value: SeparadorAdminParticipantes; label: string }[] = [
  { value: 'inscritos', label: 'Inscritos' },
  { value: 'por-validar', label: 'Por validar' },
  { value: 'lista-espera', label: 'Lista de espera' },
  { value: 'cancelados', label: 'Cancelados' },
]

const ESTADOS: Record<SeparadorAdminParticipantes, RegistrationStatus[]> = {
  inscritos: ['confirmada'],
  'por-validar': ['pendente'],
  'lista-espera': ['lista-espera'],
  cancelados: ['cancelada', 'recusada'],
}

export const ESTADO_PARTICIPANTE: Record<RegistrationStatus, { label: string; tone: BadgeTone }> = {
  confirmada: { label: 'Inscrito', tone: 'success' },
  pendente: { label: 'Por validar', tone: 'warning' },
  'lista-espera': { label: 'Lista de espera', tone: 'info' },
  cancelada: { label: 'Cancelado', tone: 'danger' },
  recusada: { label: 'Recusado', tone: 'danger' },
}

export const POR_PAGINA_PARTICIPANTES = 6

export function isSeparadorAdminParticipantes(value: string | null): value is SeparadorAdminParticipantes {
  return SEPARADORES_ADMIN_PARTICIPANTES.some((item) => item.value === value)
}

export function participantesAdmin(db: AppData, eventId: string): Record<SeparadorAdminParticipantes, Participante[]> {
  const rows = db.registrations
    .filter((registration) => registration.eventId === eventId)
    .map((registration) => ({ registration, user: db.users.find((item) => item.id === registration.userId) }))
    .filter((row): row is Participante => !!row.user)
    .sort((a, b) => a.registration.registeredAt.localeCompare(b.registration.registeredAt))

  return {
    inscritos: rows.filter((row) => ESTADOS.inscritos.includes(row.registration.status)),
    'por-validar': rows.filter((row) => ESTADOS['por-validar'].includes(row.registration.status)),
    'lista-espera': rows.filter((row) => ESTADOS['lista-espera'].includes(row.registration.status)),
    cancelados: rows.filter((row) => ESTADOS.cancelados.includes(row.registration.status)),
  }
}

export function pesquisarParticipantes(rows: Participante[], query: string): Participante[] {
  const term = query.trim().toLocaleLowerCase('pt')
  if (!term) return rows
  return rows.filter(({ user }) => `${user.name} ${user.email}`.toLocaleLowerCase('pt').includes(term))
}

export function cursoCurto(user: User): string {
  if (user.role !== 'estudante') return user.roleLabel
  return user.course.replace(/^Engenharia\b/, 'Eng.')
}

export function anoDe(user: User): string {
  return user.role === 'estudante' ? `${user.year}.º ano` : '—'
}
