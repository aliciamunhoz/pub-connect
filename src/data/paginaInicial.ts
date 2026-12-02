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

const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

export type ProximoEvento = {
  event: AcademicEvent
  registration: Registration | null
}

export type Sugestoes = {
  basedOn: string[]
  event: AcademicEvent | null
  group: Group | null
  opportunity: Opportunity | null
}

function activeRegistrations(db: AppData, userId: string) {
  return db.registrations.filter((item) => item.userId === userId && ACTIVE_STATUSES.includes(item.status))
}

function isUpcoming(event: AcademicEvent, reference: number) {
  return toTime(event.date) >= reference && event.status !== 'cancelado' && event.status !== 'concluido'
}

export function proximosEventos(db: AppData, userId: string, limit = 3, reference = Date.now()): ProximoEvento[] {
  const registrations = activeRegistrations(db, userId)
  const registeredIds = new Set(registrations.map((item) => item.eventId))
  const byDate = (a: ProximoEvento, b: ProximoEvento) => toTime(a.event.date) - toTime(b.event.date)

  const mine = registrations
    .map((registration) => ({ registration, event: db.events.find((item) => item.id === registration.eventId) }))
    .filter((item): item is ProximoEvento & { registration: Registration } => !!item.event && isUpcoming(item.event, reference))
    .sort(byDate)
    .slice(0, limit)

  if (mine.length >= limit) return mine

  const others = db.events
    .filter((event) => event.status === 'publicado' && !registeredIds.has(event.id) && isUpcoming(event, reference))
    .map((event) => ({ event, registration: null }))
    .sort(byDate)
    .slice(0, limit - mine.length)

  return [...mine, ...others]
}

export function ultimasNotificacoes(db: AppData, userId: string, limit = 3): AppNotification[] {
  return db.notifications
    .filter((item) => item.userId === userId)
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt))
    .slice(0, limit)
}

function matches(interests: string[], topics: string[] = []) {
  return interests.filter((interest) => topics.includes(interest))
}

function best<T>(items: T[], topics: (item: T) => string[] | undefined, interests: string[], tieBreak: (a: T, b: T) => number) {
  return (
    items
      .map((item) => ({ item, score: matches(interests, topics(item)).length }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || tieBreak(a.item, b.item))[0]?.item ?? null
  )
}

export function sugestoesPara(db: AppData, userId: string, reference = Date.now()): Sugestoes {
  const user = db.users.find((item) => item.id === userId)
  const interests = user?.interests ?? []
  const registeredIds = new Set(activeRegistrations(db, userId).map((item) => item.eventId))

  const event = best(
    db.events.filter((item) => item.status === 'publicado' && !registeredIds.has(item.id) && isUpcoming(item, reference)),
    (item) => item.interests,
    interests,
    (a, b) => toTime(a.date) - toTime(b.date),
  )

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

  const opportunity = best(
    db.opportunities.filter(
      (item) => item.status === 'ativa' && !item.savedBy.includes(userId) && toTime(item.deadline) >= reference,
    ),
    (item) => item.tags,
    interests,
    (a, b) => toTime(a.deadline) - toTime(b.deadline),
  )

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
