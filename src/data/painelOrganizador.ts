import type { AcademicEvent, AppData, User } from '../types'
import { toTime } from '../utils/format'
import { interessadosPorConvidar } from './admin'
import { occupancy } from './agenda'
import { isOwnEvent } from './organizador'
import { organizerManagePath } from '../routeTable'

const ACTIVE: AcademicEvent['status'][] = ['publicado', 'pendente']

export type Kpi = { label: string; value: string; note: string }

export type SugestaoOrganizador = { id: string; text: string; action: string; to: string }

export function meusEventos(db: AppData, user: User): AcademicEvent[] {
  return db.events.filter((event) => isOwnEvent(user, event))
}

export function meusProximosEventos(db: AppData, user: User, reference = Date.now(), limit = 3): AcademicEvent[] {
  return meusEventos(db, user)
    .filter((event) => ACTIVE.includes(event.status) && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
    .slice(0, limit)
}

export function kpisOrganizador(db: AppData, user: User, reference = Date.now()): Kpi[] {
  const mine = meusEventos(db, user)
  const active = mine.filter((event) => ACTIVE.includes(event.status) && toTime(event.date) >= reference)
  const drafts = mine.filter((event) => event.status === 'rascunho').length
  const pending = active.reduce((sum, event) => sum + event.pendingValidation, 0)
  const mostPending = [...active].sort((a, b) => b.pendingValidation - a.pendingValidation)[0]
  const confirmed = active.reduce((sum, event) => sum + (event.registered ?? 0), 0)
  const mineIds = new Set(mine.map((event) => event.id))
  const marked = db.registrations.filter((item) => mineIds.has(item.eventId) && item.attendance)
  const present = marked.filter((item) => item.attendance === 'presente').length
  const rate = marked.length > 0 ? `${Math.round((present / marked.length) * 100)}%` : '—'

  return [
    {
      label: 'Os meus eventos ativos',
      value: String(active.length),
      note: drafts === 1 ? '1 em rascunho' : `${drafts} em rascunho`,
    },
    {
      label: 'Inscrições por validar',
      value: String(pending),
      note: pending > 0 && mostPending ? mostPending.title : 'Tudo validado',
    },
    { label: 'Participantes confirmados', value: String(confirmed), note: 'nos teus próximos eventos' },
    {
      label: 'Taxa de presença',
      value: rate,
      note:
        marked.length === 0
          ? 'ainda sem presenças registadas'
          : `${marked.length} ${marked.length === 1 ? 'presença registada' : 'presenças registadas'}`,
    },
  ]
}

export function sugestoesOrganizador(db: AppData, user: User, reference = Date.now()): SugestaoOrganizador[] {
  const upcoming = meusProximosEventos(db, user, reference, Infinity)
  const suggestions: SugestaoOrganizador[] = []

  const busiest = upcoming
    .filter((event) => event.status === 'publicado' && event.capacity !== null)
    .sort((a, b) => occupancy(b) - occupancy(a))[0]
  if (busiest && occupancy(busiest) >= 75) {
    suggestions.push({
      id: 'capacidade',
      text: `${busiest.title} está a ${occupancy(busiest)}% da capacidade`,
      action: 'Gerir participantes',
      to: organizerManagePath(busiest.id, 'participantes'),
    })
  }

  const promotion = upcoming
    .filter((event) => event.status === 'publicado')
    .flatMap((event) =>
      (event.interests ?? []).map((topic) => ({ event, topic, count: interessadosPorConvidar(db, event, topic).length })),
    )
    .find((item) => item.count > 0)
  if (promotion) {
    const { event: next, topic, count } = promotion
    suggestions.push({
      id: 'interesse',
      text: `${count} ${count === 1 ? 'estudante' : 'estudantes'} com interesse em ${topic}`,
      action: 'Divulgar o próximo evento',
      to: `/organizador/notificacoes/nova?evento=${encodeURIComponent(next.id)}`,
    })
  }

  const busyLocations = new Set(
    db.events
      .filter((event) => ACTIVE.includes(event.status) && toTime(event.date) >= reference)
      .map((event) => event.locationId)
      .filter(Boolean),
  )
  const free = db.locations.find(
    (location) => ['edificios', 'salas'].includes(location.category) && !busyLocations.has(location.id),
  )
  if (free) {
    suggestions.push({
      id: 'local',
      text: `${free.name} sem eventos agendados`,
      action: 'Reservar para um novo evento',
      to: `/organizador/eventos/novo?local=${encodeURIComponent(free.id)}`,
    })
  }

  return suggestions
}

export function eventoParaOrganizador(db: AppData, user: User, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  if (!event) return null
  if (isOwnEvent(user, event)) return event
  return ['publicado', 'concluido', 'cancelado'].includes(event.status) ? event : null
}

export type SeparadorEventos = 'ativos' | 'rascunhos' | 'terminados'

export const SEPARADORES_EVENTOS: { value: SeparadorEventos; label: string }[] = [
  { value: 'ativos', label: 'Ativos' },
  { value: 'rascunhos', label: 'Rascunhos' },
  { value: 'terminados', label: 'Terminados' },
]

export function isSeparadorEventos(value: string | null): value is SeparadorEventos {
  return SEPARADORES_EVENTOS.some((item) => item.value === value)
}

export function separadorDoEvento(event: AcademicEvent, reference = Date.now()): SeparadorEventos {
  if (event.status === 'rascunho') return 'rascunhos'
  if (ACTIVE.includes(event.status) && toTime(event.date) >= reference) return 'ativos'
  return 'terminados'
}

export function meusEventosPorSeparador(
  db: AppData,
  user: User,
  reference = Date.now(),
): Record<SeparadorEventos, AcademicEvent[]> {
  const groups: Record<SeparadorEventos, AcademicEvent[]> = { ativos: [], rascunhos: [], terminados: [] }
  const sorted = [...meusEventos(db, user)].sort((a, b) => toTime(a.date) - toTime(b.date))
  for (const event of sorted) groups[separadorDoEvento(event, reference)].push(event)
  return groups
}
