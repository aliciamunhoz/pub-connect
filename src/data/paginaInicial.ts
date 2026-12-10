import type {
  AcademicEvent,
  AppData,
  AppNotification,
  Group,
  Opportunity,
  Registration,
  RegistrationStatus,
} from '../types'
import { toTime } from '../utils/format'

/** Estados que contam como inscrição ativa. */
const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

/** Evento da página inicial, com a inscrição do estudante se existir. */
export type ProximoEvento = {
  event: AcademicEvent
  registration: Registration | null
}

/** Sugestões da página inicial (eventos e grupos) com base nos interesses. */
export type Sugestoes = {
  basedOn: string[]
  event: AcademicEvent | null
  group: Group | null
  opportunity: Opportunity | null
}

/** Inscrições ativas do estudante. */
function activeRegistrations(db: AppData, userId: string) {
  return db.registrations.filter((item) => item.userId === userId && ACTIVE_STATUSES.includes(item.status))
}

/** Evento futuro que não foi cancelado nem está em rascunho. */
function isUpcoming(event: AcademicEvent, reference: number) {
  // Eventos cancelados ou concluídos não aparecem como próximos.
  return toTime(event.date) >= reference && event.status !== 'cancelado' && event.status !== 'concluido'
}

/**
 * Próximos eventos do estudante: primeiro aqueles em que está inscrito, completados com outros eventos publicados.
 */
export function proximosEventos(db: AppData, userId: string, limit = 3, reference = Date.now()): ProximoEvento[] {
  const registrations = activeRegistrations(db, userId)
  const registeredIds = new Set(registrations.map((item) => item.eventId))
  const byDate = (a: ProximoEvento, b: ProximoEvento) => toTime(a.event.date) - toTime(b.event.date)

  // Primeiro os eventos em que o estudante está inscrito.
  const mine = registrations
    .map((registration) => ({ registration, event: db.events.find((item) => item.id === registration.eventId) }))
    .filter((item): item is ProximoEvento & { registration: Registration } => !!item.event && isUpcoming(item.event, reference))
    .sort(byDate)
    .slice(0, limit)

  // Se já chegam para encher a lista, não sugere outros.
  if (mine.length >= limit) return mine

  // Completa com eventos publicados em que ainda não se inscreveu.
  const others = db.events
    .filter((event) => event.status === 'publicado' && !registeredIds.has(event.id) && isUpcoming(event, reference))
    .map((event) => ({ event, registration: null }))
    .sort(byDate)
    .slice(0, limit - mine.length)

  return [...mine, ...others]
}

/** Notificações mais recentes do utilizador. */
export function ultimasNotificacoes(db: AppData, userId: string, limit = 3): AppNotification[] {
  return db.notifications
    .filter((item) => item.userId === userId)
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt))
    .slice(0, limit)
}

/** Interesses do estudante que coincidem com os temas de um item. */
function matches(interests: string[], topics: string[] = []) {
  return interests.filter((interest) => topics.includes(interest))
}

/** Item com mais interesses em comum (em empate, decide `tieBreak`); `null` se nenhum coincidir. */
function best<T>(items: T[], topics: (item: T) => string[] | undefined, interests: string[], tieBreak: (a: T, b: T) => number) {
  return (
    items
      .map((item) => ({ item, score: matches(interests, topics(item)).length }))
      // Descarta itens sem nenhum interesse em comum e fica com o de maior pontuação.
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || tieBreak(a.item, b.item))[0]?.item ?? null
  )
}

/** Eventos e grupos sugeridos ao estudante, excluindo os que já frequenta. */
export function sugestoesPara(db: AppData, userId: string, reference = Date.now()): Sugestoes {
  const user = db.users.find((item) => item.id === userId)
  const interests = user?.interests ?? []
  const registeredIds = new Set(activeRegistrations(db, userId).map((item) => item.eventId))

  // Evento: o mais próximo entre os mais relevantes, excluindo aqueles em que já está inscrito.
  const event = best(
    db.events.filter((item) => item.status === 'publicado' && !registeredIds.has(item.id) && isUpcoming(item, reference)),
    (item) => item.interests,
    interests,
    (a, b) => toTime(a.date) - toTime(b.date),
  )

  // Grupo: o com mais membros entre os mais relevantes, excluindo os seus e os pedidos pendentes.
  const group = best(
    db.groups.filter(
      (item) =>
        item.status === 'ativo' &&
        !item.memberIds.includes(userId) &&
        !item.joinRequests.some((request) => request.userId === userId && request.status === 'pendente'),
    ),
    (item) => item.interests,
    interests,
    (a, b) => b.membersCount - a.membersCount,
  )

  // Oportunidade: a com prazo mais próximo, excluindo as guardadas e as fechadas.
  const opportunity = best(
    db.opportunities.filter(
      (item) => item.status === 'ativa' && !item.savedBy.includes(userId) && toTime(item.deadline) >= reference,
    ),
    (item) => item.tags,
    interests,
    (a, b) => toTime(a.deadline) - toTime(b.deadline),
  )

  // Interesses que justificam as sugestões, mostrados como "Porque gostas de …".
  const used = new Set([
    ...matches(interests, event?.interests),
    ...matches(interests, group?.interests),
    ...matches(interests, opportunity?.tags),
  ])

  return {
    basedOn: interests.filter((interest) => used.has(interest)),
    event,
    group,
    opportunity,
  }
}
