import type { AcademicEvent, AppData, User } from '../types'
import { option, t, tc } from '../i18n/translate'
import { interestLabel } from '../i18n/labels'
import { toTime } from '../utils/format'
import { interessadosPorConvidar } from './admin'
import { occupancy } from './agenda'
import { isOwnEvent } from './organizador'
import { organizerManagePath } from '../routeTable'

/** Estados de evento considerados ativos. */
const ACTIVE: AcademicEvent['status'][] = ['publicado', 'pendente']

/** Indicador do painel do organizador. */
export type Kpi = { label: string; value: string; note: string }

/** Sugestão de ação no painel do organizador. */
export type SugestaoOrganizador = { id: string; text: string; action: string; to: string }

/** Eventos que o organizador gere. */
export function meusEventos(db: AppData, user: User): AcademicEvent[] {
  return db.events.filter((event) => isOwnEvent(user, event))
}

/** Próximos eventos ativos do organizador. */
export function meusProximosEventos(db: AppData, user: User, reference = Date.now(), limit = 3): AcademicEvent[] {
  return meusEventos(db, user)
    .filter((event) => ACTIVE.includes(event.status) && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
    .slice(0, limit)
}

/** Indicadores do painel (no idioma atual): eventos ativos, inscrições por validar, confirmados e taxa de presença. */
export function kpisOrganizador(db: AppData, user: User, reference = Date.now()): Kpi[] {
  const mine = meusEventos(db, user)
  const active = mine.filter((event) => ACTIVE.includes(event.status) && toTime(event.date) >= reference)
  const drafts = mine.filter((event) => event.status === 'rascunho').length
  // Soma das inscrições por validar em todos os eventos ativos.
  const pending = active.reduce((sum, event) => sum + event.pendingValidation, 0)
  // Evento com mais validações em falta, para o link do indicador.
  const mostPending = [...active].sort((a, b) => b.pendingValidation - a.pendingValidation)[0]
  const confirmed = active.reduce((sum, event) => sum + (event.registered ?? 0), 0)
  const mineIds = new Set(mine.map((event) => event.id))
  // Taxa de presença: presentes sobre as inscrições em que a presença já foi registada.
  const marked = db.registrations.filter((item) => mineIds.has(item.eventId) && item.attendance)
  const present = marked.filter((item) => item.attendance === 'presente').length
  const rate = marked.length > 0 ? `${Math.round((present / marked.length) * 100)}%` : '—'

  return [
    {
      label: t('kpiOrganizador.ativos'),
      value: String(active.length),
      note: tc(drafts, 'kpiOrganizador.rascunhos.um', 'kpiOrganizador.rascunhos.varios'),
    },
    {
      label: t('kpiOrganizador.porValidar'),
      value: String(pending),
      note: pending > 0 && mostPending ? mostPending.title : t('kpiOrganizador.tudoValidado'),
    },
    {
      label: t('kpiOrganizador.confirmados'),
      value: String(confirmed),
      note: t('kpiOrganizador.confirmadosNota'),
    },
    {
      label: t('kpiOrganizador.presenca'),
      value: rate,
      note:
        marked.length === 0
          ? t('kpiOrganizador.semPresencas')
          : tc(marked.length, 'kpiOrganizador.presencas.um', 'kpiOrganizador.presencas.varios'),
    },
  ]
}

/** Sugestões de ação no painel, no idioma atual (validar inscrições, divulgar o próximo evento, …). */
export function sugestoesOrganizador(db: AppData, user: User, reference = Date.now()): SugestaoOrganizador[] {
  const upcoming = meusProximosEventos(db, user, reference, Infinity)
  const suggestions: SugestaoOrganizador[] = []

  // Sugestão 1: evento publicado com 75% ou mais de ocupação.
  const busiest = upcoming
    .filter((event) => event.status === 'publicado' && event.capacity !== null)
    .sort((a, b) => occupancy(b) - occupancy(a))[0]
  if (busiest && occupancy(busiest) >= 75) {
    suggestions.push({
      id: 'capacidade',
      text: t('sugestaoOrganizador.capacidade', { title: busiest.title, percent: occupancy(busiest) }),
      action: t('sugestaoOrganizador.gerirParticipantes'),
      to: organizerManagePath(busiest.id, 'participantes'),
    })
  }

  // Sugestão 2: divulgar o primeiro evento com interessados por convidar.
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
      text: tc(count, 'sugestaoOrganizador.interessados.um', 'sugestaoOrganizador.interessados.varios', {
        topic: interestLabel(topic),
      }),
      action: t('sugestaoOrganizador.divulgar'),
      to: `/organizador/notificacoes/nova?evento=${encodeURIComponent(next.id)}`,
    })
  }

  // Sugestão 3: um edifício ou sala sem eventos marcados.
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
      text: t('sugestaoOrganizador.localLivre', { name: free.name }),
      action: t('sugestaoOrganizador.reservar'),
      to: `/organizador/eventos/novo?local=${encodeURIComponent(free.id)}`,
    })
  }

  return suggestions
}

/** Evento que o organizador pode abrir: os seus em qualquer estado, os outros só se forem públicos. */
export function eventoParaOrganizador(db: AppData, user: User, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  if (!event) return null
  if (isOwnEvent(user, event)) return event
  // Eventos de outros só se forem públicos (rascunhos e pendentes ficam escondidos).
  return ['publicado', 'concluido', 'cancelado'].includes(event.status) ? event : null
}

/** Separadores da página "Os meus eventos". */
export type SeparadorEventos = 'ativos' | 'rascunhos' | 'terminados'

/** Rótulos dos separadores. */
export const SEPARADORES_EVENTOS: { value: SeparadorEventos; label: string }[] = [
  option('ativos', 'meusEventos.sepAtivos'),
  option('rascunhos', 'meusEventos.sepRascunhos'),
  option('terminados', 'meusEventos.sepTerminados'),
]

/** Valida o separador lido do URL. */
export function isSeparadorEventos(value: string | null): value is SeparadorEventos {
  return SEPARADORES_EVENTOS.some((item) => item.value === value)
}

/** Separador em que um evento aparece. */
export function separadorDoEvento(event: AcademicEvent, reference = Date.now()): SeparadorEventos {
  if (event.status === 'rascunho') return 'rascunhos'
  if (ACTIVE.includes(event.status) && toTime(event.date) >= reference) return 'ativos'
  return 'terminados'
}

/** Eventos do organizador agrupados por separador. */
export function meusEventosPorSeparador(
  db: AppData,
  user: User,
  reference = Date.now(),
): Record<SeparadorEventos, AcademicEvent[]> {
  const groups: Record<SeparadorEventos, AcademicEvent[]> = { ativos: [], rascunhos: [], terminados: [] }
  // Ordena por data uma vez e distribui pelos separadores.
  const sorted = [...meusEventos(db, user)].sort((a, b) => toTime(a.date) - toTime(b.date))
  for (const event of sorted) groups[separadorDoEvento(event, reference)].push(event)
  return groups
}
