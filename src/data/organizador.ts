import type { AcademicEvent, AppData, CapacityUnit, EventCover, EventType, ProgramItem, Registration, User } from '../types'
import { loadDb, saveDb } from './store'
import { EVENT_TYPE_LABELS, now, pushNotification, requireRole, requireText, uniqueId } from './utils'

export type NovoEvento = {
  title: string
  type: EventType
  date: string
  location?: string
  locationId?: string | null
  capacity: number | null
  capacityUnit?: CapacityUnit
  description?: string
  program?: ProgramItem[]
  organizer?: string
  price?: string
  certificate?: boolean
  endTime?: string
  cover?: EventCover | null
  requiresValidation?: boolean
  reminder24h?: boolean
  rascunho?: boolean
}

export function isOwnEvent(user: User, event: AcademicEvent): boolean {
  if (user.role === 'admin') return true
  if (event.createdBy === user.id) return true
  return user.role === 'organizador' && event.organizer === user.entity
}

function validarNovoEvento(db: AppData, input: NovoEvento) {
  const title = requireText(input.title, 'Título')
  const location = input.rascunho ? input.location?.trim() || null : requireText(input.location, 'Local')
  if (Number.isNaN(Date.parse(input.date))) throw new Error('A data do evento não é válida.')
  if (!input.rascunho && input.date < now()) throw new Error('A data não pode ser anterior a hoje.')
  const capacityRequired = !input.rascunho || input.capacity !== null
  if (capacityRequired && (input.capacity === null || !Number.isInteger(input.capacity) || input.capacity <= 0)) {
    throw new Error('As vagas têm de ser um número positivo.')
  }
  if (input.locationId && !db.locations.some((l) => l.id === input.locationId)) throw new Error('Local do mapa não encontrado.')
  return { title, location }
}

function camposDoEvento(input: NovoEvento, title: string, location: string | null) {
  return {
    title,
    type: input.type,
    typeLabel: EVENT_TYPE_LABELS[input.type],
    date: input.date,
    location,
    locationId: input.locationId ?? null,
    capacity: input.capacity,
    capacityUnit: input.capacityUnit ?? 'vagas',
    price: input.price ?? 'Gratuito',
    certificate: input.certificate ?? true,
    description: input.description?.trim() ?? '',
    program: input.program ?? [],
    endTime: input.endTime,
    cover: input.cover ?? undefined,
    requiresValidation: input.requiresValidation ?? true,
    reminder24h: input.reminder24h ?? false,
  } satisfies Partial<AcademicEvent>
}

function avisarSubmissao(db: AppData, user: User, event: AcademicEvent) {
  if (event.status !== 'pendente') return
  const link = { type: 'event' as const, id: event.id }
  for (const admin of db.users.filter((item) => item.role === 'admin')) {
    pushNotification(db, admin.id, `Novo evento para aprovação: "${event.title}"`, 'aprovacoes', 'Aprovações', link)
  }
  pushNotification(db, user.id, `Evento "${event.title}" em revisão pela administração`, 'aprovacoes', 'Aprovações', link)
}

export async function criarEvento(userId: string, input: NovoEvento): Promise<AcademicEvent> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const { title, location } = validarNovoEvento(db, input)
  const status = input.rascunho ? 'rascunho' : user.role === 'admin' ? 'publicado' : 'pendente'

  const event: AcademicEvent = {
    ...camposDoEvento(input, title, location),
    id: uniqueId(title, db.events),
    organizer: input.organizer?.trim() || ('entity' in user ? user.entity : user.name),
    createdBy: user.id,
    status,
    registered: 0,
    pendingValidation: 0,
    waitlist: 0,
  }

  db.events.push(event)
  avisarSubmissao(db, user, event)
  saveDb(db)
  return event
}

export function rascunhoDe(db: AppData, user: User, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  return event && event.status === 'rascunho' && isOwnEvent(user, event) ? event : null
}

export async function atualizarRascunho(userId: string, eventId: string, input: NovoEvento): Promise<AcademicEvent> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const event = rascunhoDe(db, user, eventId)
  if (!event) throw new Error('Este rascunho já não existe ou não te pertence.')
  const { title, location } = validarNovoEvento(db, input)

  Object.assign(event, camposDoEvento(input, title, location))
  if (!event.cover) delete event.cover
  event.status = input.rascunho ? 'rascunho' : user.role === 'admin' ? 'publicado' : 'pendente'

  avisarSubmissao(db, user, event)
  saveDb(db)
  return event
}

function findManagedRegistration(db: AppData, userId: string, registrationId: string) {
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const registration = db.registrations.find((r) => r.id === registrationId)
  if (!registration) throw new Error('Inscrição não encontrada.')
  const event = db.events.find((e) => e.id === registration.eventId)
  if (!event) throw new Error('Evento não encontrado.')
  if (!isOwnEvent(user, event)) throw new Error('Só podes gerir inscrições dos teus eventos.')
  if (registration.status !== 'pendente') throw new Error('Esta inscrição já não está a aguardar validação.')
  return { registration, event }
}

export async function validarInscricao(userId: string, registrationId: string): Promise<Registration> {
  const db = await loadDb()
  const { registration, event } = findManagedRegistration(db, userId, registrationId)

  registration.status = 'confirmada'
  event.pendingValidation = Math.max(0, event.pendingValidation - 1)
  pushNotification(db, registration.userId, `Inscrição confirmada: ${event.title}`, 'inscricoes', 'Inscrições', { type: 'event', id: event.id })

  saveDb(db)
  return registration
}

export async function recusarInscricao(userId: string, registrationId: string, motivo?: string): Promise<Registration> {
  const db = await loadDb()
  const { registration, event } = findManagedRegistration(db, userId, registrationId)

  registration.status = 'recusada'
  event.pendingValidation = Math.max(0, event.pendingValidation - 1)
  event.registered = Math.max(0, (event.registered ?? 0) - 1)
  const detail = motivo?.trim() ? ` — ${motivo.trim()}` : ''
  pushNotification(db, registration.userId, `Inscrição recusada: ${event.title}${detail}`, 'inscricoes', 'Inscrições', { type: 'event', id: event.id })

  saveDb(db)
  return registration
}

export async function enviarLembrete(userId: string, eventId: string): Promise<number> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const event = db.events.find((e) => e.id === eventId)
  if (!event) throw new Error('Evento não encontrado.')
  if (!isOwnEvent(user, event)) throw new Error('Só podes enviar lembretes dos teus eventos.')
  if (event.status !== 'publicado') throw new Error('Só podes enviar lembretes de eventos publicados.')
  const recipients = [
    ...new Set(db.registrations.filter((r) => r.eventId === event.id && r.status === 'confirmada').map((r) => r.userId)),
  ]
  recipients.forEach((recipient) =>
    pushNotification(db, recipient, `Lembrete: ${event.title}`, 'lembrete', 'Lembrete', { type: 'event', id: event.id }),
  )
  if (recipients.length > 0) saveDb(db)
  return recipients.length
}
