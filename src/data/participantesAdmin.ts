import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, RegistrationStatus, User } from '../types'
import type { Participante } from './participantes'
import { option, t } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'

/** Separadores da lista de participantes do administrador. */
export type SeparadorAdminParticipantes = 'inscritos' | 'por-validar' | 'lista-espera' | 'cancelados'

/**
 * Estado de inscrição com o rótulo lido na hora (getter), para acompanhar a mudança de idioma.
 */
function estado(key: MessageKey, tone: BadgeTone): { label: string; tone: BadgeTone } {
  return {
    get label() {
      return t(key)
    },
    tone,
  }
}

/** Rótulos dos separadores. */
export const SEPARADORES_ADMIN_PARTICIPANTES: { value: SeparadorAdminParticipantes; label: string }[] = [
  option('inscritos', 'adminParticipantes.sepInscritos'),
  option('por-validar', 'adminParticipantes.sepPorValidar'),
  option('lista-espera', 'adminParticipantes.sepEspera'),
  option('cancelados', 'adminParticipantes.sepCancelados'),
]

/** Estados de inscrição incluídos em cada separador. */
const ESTADOS: Record<SeparadorAdminParticipantes, RegistrationStatus[]> = {
  inscritos: ['confirmada'],
  'por-validar': ['pendente'],
  'lista-espera': ['lista-espera'],
  cancelados: ['cancelada', 'recusada'],
}

/** Rótulo e cor do badge de cada estado de inscrição. */
export const ESTADO_PARTICIPANTE: Record<RegistrationStatus, { label: string; tone: BadgeTone }> = {
  confirmada: estado('adminParticipantes.inscrito', 'success'),
  pendente: estado('adminParticipantes.porValidar', 'warning'),
  'lista-espera': estado('adminParticipantes.espera', 'info'),
  cancelada: estado('adminParticipantes.cancelado', 'danger'),
  recusada: estado('adminParticipantes.recusado', 'danger'),
}

/** Participantes por página. */
export const POR_PAGINA_PARTICIPANTES = 6

/** Valida o separador lido do URL. */
export function isSeparadorAdminParticipantes(value: string | null): value is SeparadorAdminParticipantes {
  return SEPARADORES_ADMIN_PARTICIPANTES.some((item) => item.value === value)
}

/** Participantes do evento agrupados por separador. */
export function participantesAdmin(db: AppData, eventId: string): Record<SeparadorAdminParticipantes, Participante[]> {
  const rows = db.registrations
    .filter((registration) => registration.eventId === eventId)
    .map((registration) => ({ registration, user: db.users.find((item) => item.id === registration.userId) }))
    .filter((row): row is Participante => !!row.user)
    .sort((a, b) => a.registration.registeredAt.localeCompare(b.registration.registeredAt))

  // Distribui as inscrições pelos separadores conforme o estado (ver ESTADOS).
  return {
    inscritos: rows.filter((row) => ESTADOS.inscritos.includes(row.registration.status)),
    'por-validar': rows.filter((row) => ESTADOS['por-validar'].includes(row.registration.status)),
    'lista-espera': rows.filter((row) => ESTADOS['lista-espera'].includes(row.registration.status)),
    cancelados: rows.filter((row) => ESTADOS.cancelados.includes(row.registration.status)),
  }
}

/** Pesquisa participantes por nome ou email. */
export function pesquisarParticipantes(rows: Participante[], query: string): Participante[] {
  // Pesquisa simples no nome e no email, sem distinguir maiúsculas.
  const term = query.trim().toLocaleLowerCase('pt')
  if (!term) return rows
  return rows.filter(({ user }) => `${user.name} ${user.email}`.toLocaleLowerCase('pt').includes(term))
}

/** Curso abreviado; para staff, o cargo. */
export function cursoCurto(user: User): string {
  if (user.role !== 'estudante') return user.roleLabel
  // Abrevia "Engenharia" para caber na tabela.
  return user.course.replace(/^Engenharia\b/, 'Eng.')
}

/** Ano curricular do estudante ou `—`. */
export function anoDe(user: User): string {
  return user.role === 'estudante' ? t('comum.ano', { year: user.year }) : '—'
}
