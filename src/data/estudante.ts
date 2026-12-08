import type {
  AppData,
  AppNotification,
  Group,
  GroupSession,
  Language,
  NotificationPrefs,
  Opportunity,
  Registration,
  RegistrationStatus,
} from '../types'
import { loadDb, saveDb } from './store'
import { findUser, now, pushNotification, requireText } from './utils'

const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

function registrationId(eventId: string, userId: string): string {
  return `r-${eventId}-${userId.replace(/^u-/, '')}`
}

function findActiveRegistration(db: AppData, userId: string, eventId: string) {
  return db.registrations.find(
    (r) => r.userId === userId && r.eventId === eventId && ACTIVE_STATUSES.includes(r.status),
  )
}

export async function inscrever(userId: string, eventId: string): Promise<Registration> {
  const db = await loadDb()
  findUser(db, userId)
  const event = db.events.find((e) => e.id === eventId)
  if (!event) throw new Error('Evento não encontrado.')
  if (event.status !== 'publicado') throw new Error('Este evento não está aberto a inscrições.')
  if (event.registrationDeadline && now() > event.registrationDeadline) throw new Error('As inscrições para este evento já terminaram.')
  if (findActiveRegistration(db, userId, eventId)) throw new Error('Já estás inscrito neste evento.')

  const isFull = event.capacity !== null && (event.registered ?? 0) >= event.capacity
  const status: RegistrationStatus = isFull ? 'lista-espera' : 'confirmada'

  if (isFull) {
    event.waitlist += 1
  } else {
    event.registered = (event.registered ?? 0) + 1
  }

  const id = registrationId(eventId, userId)
  const registration: Registration = {
    id,
    eventId,
    userId,
    status,
    registeredAt: now(),
    attendance: null,
  }

  const previous = db.registrations.findIndex((r) => r.id === id)
  if (previous >= 0) {
    db.registrations[previous] = registration
  } else {
    db.registrations.push(registration)
  }

  saveDb(db)
  return registration
}

export async function cancelarInscricao(userId: string, eventId: string): Promise<Registration> {
  const db = await loadDb()
  const registration = findActiveRegistration(db, userId, eventId)
  if (!registration) throw new Error('Não tens uma inscrição ativa neste evento.')
  const event = db.events.find((e) => e.id === eventId)

  if (event) {
    if (registration.status === 'lista-espera') {
      event.waitlist = Math.max(0, event.waitlist - 1)
    } else {
      event.registered = Math.max(0, (event.registered ?? 0) - 1)
      if (registration.status === 'pendente') {
        event.pendingValidation = Math.max(0, event.pendingValidation - 1)
      }
    }
  }

  registration.status = 'cancelada'
  saveDb(db)
  return registration
}

export type AdesaoResultado = {
  group: Group
  result: 'membro' | 'pedido'
}

export async function aderirGrupo(userId: string, groupId: string): Promise<AdesaoResultado> {
  const db = await loadDb()
  findUser(db, userId)
  const group = db.groups.find((g) => g.id === groupId)
  if (!group) throw new Error('Grupo não encontrado.')
  if (group.status !== 'ativo') throw new Error('Este grupo não está disponível.')
  if (group.memberIds.includes(userId)) throw new Error('Já és membro deste grupo.')

  if (group.access === 'livre') {
    group.memberIds.push(userId)
    group.membersCount += 1
    saveDb(db)
    return { group, result: 'membro' }
  }

  const pending = group.joinRequests.find((j) => j.userId === userId && j.status === 'pendente')
  if (pending) throw new Error('Já tens um pedido de adesão pendente neste grupo.')
  group.joinRequests = group.joinRequests.filter((j) => j.userId !== userId)
  group.joinRequests.push({ userId, requestedAt: now(), status: 'pendente' })
  saveDb(db)
  return { group, result: 'pedido' }
}

export async function marcarNotificacaoLida(userId: string, notificationId: string): Promise<AppNotification> {
  const db = await loadDb()
  const notification = db.notifications.find((n) => n.id === notificationId)
  if (!notification || notification.userId !== userId) throw new Error('Notificação não encontrada.')
  if (!notification.read) {
    notification.read = true
    saveDb(db)
  }
  return notification
}

export async function marcarTodasLidas(userId: string, ids?: string[]): Promise<number> {
  const db = await loadDb()
  findUser(db, userId)
  const targets = db.notifications.filter(
    (n) => n.userId === userId && !n.read && (!ids || ids.includes(n.id)),
  )
  targets.forEach((n) => {
    n.read = true
  })
  if (targets.length > 0) saveDb(db)
  return targets.length
}

export async function atualizarPreferenciasNotificacoes(
  userId: string,
  prefs: NotificationPrefs,
): Promise<NotificationPrefs> {
  const db = await loadDb()
  const user = findUser(db, userId)
  user.notificationPrefs = { ...prefs }
  saveDb(db)
  return user.notificationPrefs
}

export async function atualizarInteresses(userId: string, interests: string[]): Promise<string[]> {
  const db = await loadDb()
  const user = findUser(db, userId)
  if (user.role !== 'estudante') throw new Error('Só os estudantes têm interesses.')
  const unique = [...new Set(interests.map((item) => item.trim()).filter(Boolean))]
  user.interests = unique
  saveDb(db)
  return unique
}

export async function confirmarPresenca(userId: string, eventId: string): Promise<Registration> {
  const db = await loadDb()
  const registration = findActiveRegistration(db, userId, eventId)
  if (!registration) throw new Error('Não tens uma inscrição ativa neste evento.')
  if (registration.status !== 'confirmada') throw new Error('Só podes confirmar presença depois de a inscrição estar confirmada.')
  const event = db.events.find((e) => e.id === eventId)
  if (!event || event.status !== 'publicado') throw new Error('Este evento já não aceita confirmações de presença.')
  if (!registration.presenceConfirmedAt) {
    registration.presenceConfirmedAt = now()
    saveDb(db)
  }
  return registration
}

export async function participarSessao(userId: string, groupId: string, sessionId: string): Promise<GroupSession> {
  const db = await loadDb()
  findUser(db, userId)
  const group = db.groups.find((g) => g.id === groupId)
  if (!group || group.status !== 'ativo') throw new Error('Este grupo não está disponível.')
  if (!group.memberIds.includes(userId)) throw new Error('Adere ao grupo para participares nas sessões.')
  const session = group.sessions.find((s) => s.id === sessionId)
  if (!session) throw new Error('Sessão não encontrada.')
  const attendees = session.attendeeIds ?? []
  if (attendees.includes(userId)) throw new Error('Já confirmaste a participação nesta sessão.')
  if (session.capacity !== null && (session.registered ?? 0) >= session.capacity) throw new Error('Esta sessão já está lotada.')
  session.attendeeIds = [...attendees, userId]
  if (session.registered !== null) session.registered += 1
  saveDb(db)
  return session
}

function findOpenOpportunity(db: AppData, opportunityId: string): Opportunity {
  const opportunity = db.opportunities.find((o) => o.id === opportunityId)
  if (!opportunity || opportunity.status !== 'ativa') throw new Error('Esta oportunidade já não está disponível.')
  return opportunity
}

export async function alternarGuardada(userId: string, opportunityId: string): Promise<boolean> {
  const db = await loadDb()
  findUser(db, userId)
  const opportunity = findOpenOpportunity(db, opportunityId)
  const saved = opportunity.savedBy.includes(userId)
  opportunity.savedBy = saved ? opportunity.savedBy.filter((id) => id !== userId) : [...opportunity.savedBy, userId]
  saveDb(db)
  return !saved
}

export async function candidatar(userId: string, opportunityId: string): Promise<Opportunity> {
  const db = await loadDb()
  findUser(db, userId)
  const opportunity = findOpenOpportunity(db, opportunityId)
  const applied = opportunity.appliedBy ?? []
  if (applied.includes(userId)) throw new Error('Já te candidataste a esta oportunidade.')
  if (opportunity.deadline < now().slice(0, 10)) throw new Error('O prazo de candidatura já terminou.')
  opportunity.appliedBy = [...applied, userId]
  pushNotification(
    db,
    userId,
    `Candidatura enviada: ${opportunity.title} (${opportunity.entity})`,
    'oportunidade',
    'Oportunidade',
    { type: 'opportunity', id: opportunity.id },
  )
  saveDb(db)
  return opportunity
}

export type PerfilEstudante = {
  name: string
  course: string
  year: number
  interests: string[]
  international: boolean
}

function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : (parts[0]?.[1] ?? '')
  return `${first}${last}`.toUpperCase()
}

export async function atualizarPerfil(userId: string, perfil: PerfilEstudante): Promise<PerfilEstudante> {
  const db = await loadDb()
  const user = findUser(db, userId)
  if (user.role !== 'estudante') throw new Error('Só os estudantes podem editar este perfil.')
  const name = requireText(perfil.name, 'Nome')
  const course = requireText(perfil.course, 'Curso')
  if (!Number.isInteger(perfil.year) || perfil.year < 1 || perfil.year > 5) throw new Error('Escolhe um ano entre o 1.º e o 5.º.')
  user.name = name
  user.initials = initialsOf(name)
  user.course = course
  user.year = perfil.year
  user.interests = [...new Set(perfil.interests.map((item) => item.trim()).filter(Boolean))]
  user.international = perfil.international
  saveDb(db)
  return { name, course, year: user.year, interests: user.interests, international: user.international }
}

export async function atualizarIdioma(userId: string, language: Language): Promise<Language> {
  const db = await loadDb()
  const user = findUser(db, userId)
  if (user.language !== language) {
    user.language = language
    saveDb(db)
  }
  return language
}
