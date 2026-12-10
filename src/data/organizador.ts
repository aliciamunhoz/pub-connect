import type { AcademicEvent, AppData, CapacityUnit, Certificate, EventCover, EventType, ProgramItem, User } from '../types'
import { loadDb, saveDb } from './store'
import { EVENT_TYPE_LABELS, now, pushNotification, requireRole, requireText, uniqueId } from './utils'

/** Dados para criar um evento ou rascunho do organizador. */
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
  publicar?: boolean
}

/** O administrador gere todos; o organizador só os que criou ou os da sua entidade. */
export function isOwnEvent(user: User, event: AcademicEvent): boolean {
  if (user.role === 'admin') return true
  if (event.createdBy === user.id) return true
  return user.role === 'organizador' && event.organizer === user.entity
}

/** Valida os dados do evento (num rascunho, o local é opcional). */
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

/** Converte os dados validados nos campos do evento. */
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

/** Quando o evento fica pendente, avisa os administradores para o aprovarem. */
function avisarSubmissao(db: AppData, user: User, event: AcademicEvent) {
  if (event.status !== 'pendente') return
  const link = { type: 'event' as const, id: event.id }
  for (const admin of db.users.filter((item) => item.role === 'admin')) {
    pushNotification(db, admin.id, `Novo evento para aprovação: "${event.title}"`, 'aprovacoes', 'Aprovações', link)
  }
  pushNotification(db, user.id, `Evento "${event.title}" em revisão pela administração`, 'aprovacoes', 'Aprovações', link)
}

/** Cria um evento em rascunho ou submete-o à aprovação. */
export async function criarEvento(userId: string, input: NovoEvento): Promise<AcademicEvent> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const { title, location } = validarNovoEvento(db, input)
  const status = input.rascunho ? 'rascunho' : user.role === 'admin' || input.publicar ? 'publicado' : 'pendente'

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
  if (status === 'pendente') event.submittedAt = now()

  db.events.push(event)
  avisarSubmissao(db, user, event)
  saveDb(db)
  return event
}

/** Rascunho de evento do utilizador, se existir. */
export function rascunhoDe(db: AppData, user: User, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  return event && event.status === 'rascunho' && isOwnEvent(user, event) ? event : null
}

/** Atualiza um rascunho e, se pedido, submete-o à aprovação. */
export async function atualizarRascunho(userId: string, eventId: string, input: NovoEvento): Promise<AcademicEvent> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const event = rascunhoDe(db, user, eventId)
  if (!event) throw new Error('Este rascunho já não existe ou não te pertence.')
  const { title, location } = validarNovoEvento(db, input)

  Object.assign(event, camposDoEvento(input, title, location))
  if (!event.cover) delete event.cover
  event.status = input.rascunho ? 'rascunho' : user.role === 'admin' ? 'publicado' : 'pendente'
  if (event.status === 'pendente') event.submittedAt = now()

  avisarSubmissao(db, user, event)
  saveDb(db)
  return event
}

/** Decisão sobre inscrições por validar, guardada para a poder anular. */
export type DecisaoInscricoes = {
  eventId: string
  registrationIds: string[]
  status: 'confirmada' | 'recusada'
  notificationIds: string[]
}

/** Inscrições pendentes escolhidas, todas do mesmo evento do organizador. */
function inscricoesPorValidar(db: AppData, userId: string, registrationIds: string[]) {
  const user = requireRole(db, userId, ['organizador', 'admin'])
  if (registrationIds.length === 0) throw new Error('Seleciona pelo menos uma inscrição.')
  const registrations = registrationIds.map((id) => {
    const registration = db.registrations.find((r) => r.id === id)
    if (!registration) throw new Error('Inscrição não encontrada.')
    if (registration.status !== 'pendente') throw new Error('Esta inscrição já não está a aguardar validação.')
    return registration
  })
  const eventIds = new Set(registrations.map((r) => r.eventId))
  if (eventIds.size > 1) throw new Error('As inscrições têm de ser do mesmo evento.')
  const event = db.events.find((e) => e.id === registrations[0].eventId)
  if (!event) throw new Error('Evento não encontrado.')
  if (!isOwnEvent(user, event)) throw new Error('Só podes gerir inscrições dos teus eventos.')
  return { registrations, event }
}

/** Confirma inscrições pendentes e avisa cada estudante. */
export async function validarInscricoes(userId: string, registrationIds: string[]): Promise<DecisaoInscricoes> {
  const db = await loadDb()
  const { registrations, event } = inscricoesPorValidar(db, userId, registrationIds)
  const link = { type: 'event' as const, id: event.id }

  // Guarda os ids das notificações enviadas, para o "Anular" as poder remover.
  const notificationIds = registrations.map((registration) => {
    registration.status = 'confirmada'
    return pushNotification(db, registration.userId, `Inscrição confirmada: ${event.title}`, 'inscricoes', 'Inscrições', link).id
  })
  event.pendingValidation = Math.max(0, event.pendingValidation - registrations.length)

  saveDb(db)
  return { eventId: event.id, registrationIds, status: 'confirmada', notificationIds }
}

/** Recusa inscrições pendentes, liberta as vagas e avisa cada estudante (com o motivo, se houver). */
export async function recusarInscricoes(
  userId: string,
  registrationIds: string[],
  motivo?: string,
): Promise<DecisaoInscricoes> {
  const db = await loadDb()
  const { registrations, event } = inscricoesPorValidar(db, userId, registrationIds)
  const link = { type: 'event' as const, id: event.id }
  const detail = motivo?.trim() ? ` — ${motivo.trim()}` : ''

  const notificationIds = registrations.map((registration) => {
    registration.status = 'recusada'
    return pushNotification(db, registration.userId, `Inscrição recusada: ${event.title}${detail}`, 'inscricoes', 'Inscrições', link).id
  })
  event.pendingValidation = Math.max(0, event.pendingValidation - registrations.length)
  event.registered = Math.max(0, (event.registered ?? 0) - registrations.length)

  saveDb(db)
  return { eventId: event.id, registrationIds, status: 'recusada', notificationIds }
}

/** Anula uma validação ou recusa: as inscrições voltam a pendentes e as notificações são removidas. */
export async function desfazerDecisao(userId: string, decisao: DecisaoInscricoes): Promise<void> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const event = db.events.find((e) => e.id === decisao.eventId)
  if (!event || !isOwnEvent(user, event)) throw new Error('Só podes gerir inscrições dos teus eventos.')
  const registrations = db.registrations.filter(
    // Só anula as inscrições que ainda estão no estado da decisão (ninguém mexeu entretanto).
    (r) => decisao.registrationIds.includes(r.id) && r.eventId === event.id && r.status === decisao.status,
  )
  if (registrations.length === 0) throw new Error('Já não é possível desfazer esta ação.')

  registrations.forEach((registration) => {
    registration.status = 'pendente'
  })
  event.pendingValidation += registrations.length
  // A recusa tinha libertado vagas: volta a ocupá-las.
  if (decisao.status === 'recusada') event.registered = (event.registered ?? 0) + registrations.length
  // Remove as notificações da decisão anulada, para o estudante não ver uma mensagem errada.
  db.notifications = db.notifications.filter((n) => !decisao.notificationIds.includes(n.id))

  saveDb(db)
}

/** Evento do organizador; erro se não existir ou não for dele. */
function eventoProprio(db: AppData, userId: string, eventId: string) {
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const event = db.events.find((e) => e.id === eventId)
  if (!event) throw new Error('Evento não encontrado.')
  if (!isOwnEvent(user, event)) throw new Error('Só podes gerir participantes dos teus eventos.')
  return event
}

/** Marca presença (ou falta) nas inscrições confirmadas escolhidas. */
export async function registarPresencas(
  userId: string,
  eventId: string,
  registrationIds: string[],
  presente: boolean,
): Promise<number> {
  const db = await loadDb()
  const event = eventoProprio(db, userId, eventId)
  if (registrationIds.length === 0) throw new Error('Seleciona pelo menos um participante.')
  const registrations = db.registrations.filter(
    (r) => registrationIds.includes(r.id) && r.eventId === event.id && r.status === 'confirmada',
  )
  if (registrations.length === 0) throw new Error('Só podes registar presenças de inscrições confirmadas.')
  // Um certificado emitido prova a presença, por isso esta não pode ser retirada.
  if (!presente && registrations.some((r) => r.certificate?.status === 'valido')) {
    throw new Error('Não podes anular a presença de quem já tem certificado emitido.')
  }

  const checkIn = now()
  registrations.forEach((registration) => {
    if (presente) {
      // Mantém a hora do primeiro check-in se a presença já estava marcada.
      if (registration.attendance !== 'presente') registration.checkInAt = checkIn
      registration.attendance = 'presente'
    } else {
      registration.attendance = null
      delete registration.checkInAt
    }
  })

  saveDb(db)
  return registrations.length
}

/** Gera um código de certificado único, ex.: `UPB-2027-0315-0012`. */
function codigoCertificado(db: AppData, date: string) {
  const used = new Set(db.registrations.map((r) => r.certificate?.code).filter(Boolean))
  const prefix = `UPB-${date.slice(0, 4)}-${date.slice(5, 7)}${date.slice(8, 10)}`
  let sequence = used.size + 1
  let code = `${prefix}-${String(sequence).padStart(4, '0')}`
  while (used.has(code)) {
    sequence += 1
    code = `${prefix}-${String(sequence).padStart(4, '0')}`
  }
  return code
}

/** Emite certificados para quem esteve presente e avisa cada participante. */
export async function emitirCertificados(
  userId: string,
  eventId: string,
  registrationIds: string[],
  durationHours: number,
): Promise<number> {
  const db = await loadDb()
  const event = eventoProprio(db, userId, eventId)
  if (!event.certificate) throw new Error('Este evento não inclui certificado de participação.')
  if (!Number.isFinite(durationHours) || durationHours <= 0) throw new Error('Indica a carga horária em horas.')
  if (registrationIds.length === 0) throw new Error('Seleciona pelo menos um destinatário.')
  const registrations = db.registrations.filter(
    (r) =>
      registrationIds.includes(r.id) &&
      r.eventId === event.id &&
      r.status === 'confirmada' &&
      r.attendance === 'presente' &&
      // Só presentes confirmados e sem certificado; quem já tem não recebe outro.
      r.certificate?.status !== 'valido',
  )
  if (registrations.length === 0) throw new Error('Só recebem certificado os participantes com presença confirmada.')

  const link = { type: 'event' as const, id: event.id }
  registrations.forEach((registration) => {
    const certificate: Certificate = { code: codigoCertificado(db, event.date), status: 'valido', durationHours }
    registration.certificate = certificate
    pushNotification(db, registration.userId, `Certificado disponível: ${event.title}`, 'evento', 'Certificados', link)
  })

  saveDb(db)
  return registrations.length
}

/** Envia um lembrete do evento aos inscritos confirmados. */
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
