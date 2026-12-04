import type { AcademicEvent, AppData, EventStatus, EventType, Group, Registration, StudentUser, User } from '../types'
import { formatDate, formatTime, toTime } from '../utils/format'
import { normalizeText } from './agenda'
import { hojeLocal } from './formularioEvento'
import { grupoGerido } from './nucleo'
import { criarEvento, isOwnEvent } from './organizador'
import { loadDb, saveDb } from './store'
import { pushNotification, requireRole } from './utils'

const BOOKING_STATUS: EventStatus[] = ['publicado', 'pendente']
const ACTIVE: Registration['status'][] = ['pendente', 'confirmada', 'lista-espera']

export function localDoEvento(db: AppData, locationId: string): string {
  return db.locations.find((item) => item.id === locationId)?.name ?? ''
}

export function conflitoNoDia(db: AppData, locationId: string, date: string, ignoreId?: string): AcademicEvent | null {
  if (!locationId || !date) return null
  return (
    db.events.find(
      (event) =>
        event.id !== ignoreId &&
        event.locationId === locationId &&
        BOOKING_STATUS.includes(event.status) &&
        event.date.slice(0, 10) === date,
    ) ?? null
  )
}

export function grupoDoEvento(db: AppData, user: User, eventId: string): Group | null {
  return (
    db.groups.find((group) => group.eventIds.includes(eventId) && grupoGerido(db, user, group.id) !== null) ?? null
  )
}

export type EventoNucleoForm = {
  title: string
  type: EventType
  date: string
  start: string
  capacity: string
  locationId: string
  description: string
  publicar: boolean
}

export type CampoNucleo = 'title' | 'date' | 'start' | 'capacity' | 'locationId' | 'description'

export type ErrosNucleo = Partial<Record<CampoNucleo, string>>

export const CAMPOS_NUCLEO: CampoNucleo[] = ['title', 'date', 'start', 'capacity', 'locationId', 'description']

export const CAMPOS_RASCUNHO_NUCLEO: CampoNucleo[] = ['title', 'date']

export function formularioNucleoVazio(): EventoNucleoForm {
  return {
    title: '',
    type: 'workshop',
    date: '',
    start: '',
    capacity: '',
    locationId: '',
    description: '',
    publicar: false,
  }
}

export function validarEventoNucleo(db: AppData, form: EventoNucleoForm, reference = new Date()): ErrosNucleo {
  const errors: ErrosNucleo = {}
  const today = hojeLocal(reference)
  const title = form.title.trim()

  if (!title) errors.title = 'Erro: indica o título do evento'
  else if (title.length < 3) errors.title = 'Erro: o título tem de ter pelo menos 3 caracteres'

  if (!form.date) errors.date = 'Erro: indica a data do evento'
  else if (form.date < today.date) errors.date = 'Erro: a data não pode ser anterior a hoje'

  if (!form.start) errors.start = 'Erro: indica a hora de início'
  else if (form.date === today.date && form.start < today.time) errors.start = 'Erro: a hora de início já passou'

  if (!form.capacity.trim()) {
    if (form.publicar) errors.capacity = 'Erro: indica a lotação para publicar o evento'
  } else {
    const capacity = Number(form.capacity)
    if (!Number.isInteger(capacity) || capacity <= 0) errors.capacity = 'Erro: a lotação tem de ser um número inteiro positivo'
  }

  if (!form.locationId) errors.locationId = 'Erro: seleciona a localização'
  else {
    const conflict = conflitoNoDia(db, form.locationId, form.date)
    if (conflict) errors.locationId = `Erro: a sala já está reservada nesse dia (${conflict.title})`
  }

  if (!form.description.trim()) errors.description = 'Erro: descreve o evento e o programa'

  return errors
}

export async function criarEventoDoNucleo(userId: string, groupId: string, form: EventoNucleoForm): Promise<AcademicEvent> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const group = grupoGerido(db, user, groupId)
  if (!group) throw new Error('Grupo não encontrado ou sem permissão.')

  const capacity = form.capacity.trim() ? Number(form.capacity) : null
  const event = await criarEvento(userId, {
    title: form.title,
    type: form.type,
    date: `${form.date}T${form.start || '09:00'}`,
    location: localDoEvento(db, form.locationId) || undefined,
    locationId: form.locationId || null,
    capacity,
    description: form.description,
    organizer: group.name,
    certificate: false,
    requiresValidation: false,
    rascunho: !form.publicar,
    publicar: form.publicar,
  })

  const fresh = await loadDb()
  const target = fresh.groups.find((item) => item.id === group.id)
  if (target && !target.eventIds.includes(event.id)) target.eventIds.push(event.id)
  if (target && event.status === 'publicado') {
    const link = { type: 'event' as const, id: event.id }
    for (const memberId of target.memberIds.filter((id) => id !== userId)) {
      pushNotification(fresh, memberId, `Novo evento de ${target.name}: ${event.title}`, 'evento', 'Alerta de evento', link)
    }
  }
  saveDb(fresh)
  return event
}

export type EdicaoForm = {
  title: string
  status: EventStatus
  date: string
  start: string
  end: string
  capacity: string
  locationId: string
  description: string
}

export type CampoEdicao = 'title' | 'status' | 'date' | 'start' | 'end' | 'capacity' | 'locationId'

export type ErrosEdicao = Partial<Record<CampoEdicao, string>>

export function formularioDeEdicao(event: AcademicEvent): EdicaoForm {
  return {
    title: event.title,
    status: event.status,
    date: event.date.slice(0, 10),
    start: event.date.slice(11, 16),
    end: event.endTime ?? '',
    capacity: event.capacity === null ? '' : String(event.capacity),
    locationId: event.locationId ?? '',
    description: event.description,
  }
}

export function contagemDoEvento(db: AppData, eventId: string) {
  const rows = db.registrations.filter((item) => item.eventId === eventId)
  return {
    confirmados: rows.filter((item) => item.status === 'confirmada').length,
    pendentes: rows.filter((item) => item.status === 'pendente').length,
    listaEspera: rows.filter((item) => item.status === 'lista-espera').length,
    presencas: rows.filter((item) => item.status === 'confirmada' && item.attendance === 'presente').length,
  }
}

export function mudancasLogisticas(event: AcademicEvent, form: EdicaoForm): boolean {
  const before = formularioDeEdicao(event)
  return (
    before.date !== form.date ||
    before.start !== form.start ||
    before.end !== form.end ||
    before.locationId !== form.locationId
  )
}

export function validarEdicao(db: AppData, event: AcademicEvent, form: EdicaoForm, reference = new Date()): ErrosEdicao {
  const errors: ErrosEdicao = {}
  const today = hojeLocal(reference)
  const before = formularioDeEdicao(event)
  const occupied = contagemDoEvento(db, event.id)
  const taken = occupied.confirmados + occupied.pendentes

  if (!form.title.trim()) errors.title = 'Erro: indica o título do evento'
  else if (form.title.trim().length < 3) errors.title = 'Erro: o título tem de ter pelo menos 3 caracteres'

  if (!form.date) errors.date = 'Erro: indica a data do evento'
  else if (form.date !== before.date && form.date < today.date) errors.date = 'Erro: a data não pode ser anterior a hoje'

  if (!form.start) errors.start = 'Erro: indica a hora de início'
  if (form.end && form.start && form.end <= form.start) errors.end = 'Erro: o fim tem de ser depois do início'

  if (form.status === 'concluido' && `${form.date}T${form.start}` > `${today.date}T${today.time}`) {
    errors.status = 'Erro: só podes marcar como concluído depois de o evento acontecer'
  }

  if (!form.capacity.trim()) errors.capacity = 'Erro: indica a lotação'
  else {
    const capacity = Number(form.capacity)
    if (!Number.isInteger(capacity) || capacity <= 0) errors.capacity = 'Erro: a lotação tem de ser um número inteiro positivo'
    else if (capacity < taken) errors.capacity = `Erro: já há ${taken} inscritos; a lotação não pode ser menor`
  }

  if (!form.locationId) errors.locationId = 'Erro: seleciona a sala'
  else if (form.locationId !== before.locationId || form.date !== before.date) {
    const conflict = conflitoNoDia(db, form.locationId, form.date, event.id)
    if (conflict) errors.locationId = `Erro: a sala já está reservada nesse dia (${conflict.title})`
  }

  return errors
}

function eventoGerivel(db: AppData, userId: string, eventId: string) {
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const event = db.events.find((item) => item.id === eventId)
  if (!event || !isOwnEvent(user, event)) throw new Error('Só podes gerir os teus eventos.')
  return event
}

function destinatarios(db: AppData, eventId: string): string[] {
  return [
    ...new Set(
      db.registrations.filter((item) => item.eventId === eventId && ACTIVE.includes(item.status)).map((item) => item.userId),
    ),
  ]
}

export async function editarEvento(
  userId: string,
  eventId: string,
  form: EdicaoForm,
  email: boolean,
): Promise<{ event: AcademicEvent; alerted: number }> {
  const db = await loadDb()
  const event = eventoGerivel(db, userId, eventId)
  if (['rascunho', 'cancelado'].includes(event.status)) throw new Error('Este evento não pode ser editado aqui.')
  const first = Object.values(validarEdicao(db, event, form))[0]
  if (first) throw new Error(first.replace(/^Erro: /, ''))

  const logistic = mudancasLogisticas(event, form)
  const locationName = localDoEvento(db, form.locationId)
  event.title = form.title.trim()
  event.date = `${form.date}T${form.start}`
  event.endTime = form.end || undefined
  event.capacity = Number(form.capacity)
  event.locationId = form.locationId
  event.location = locationName || event.location
  event.description = form.description.trim()
  if (event.status !== 'pendente') event.status = form.status

  let alerted = 0
  if (logistic && event.status === 'publicado') {
    const recipients = destinatarios(db, event.id)
    const channel = email ? ' (app + email)' : ''
    recipients.forEach((recipient) =>
      pushNotification(
        db,
        recipient,
        `Alteração ao evento ${event.title}: ${formatDate(event.date)} às ${formatTime(event.date)} · ${event.location ?? ''}${channel}`,
        'evento',
        'Alerta de evento',
        { type: 'event', id: event.id },
      ),
    )
    alerted = recipients.length
  }

  saveDb(db)
  return { event, alerted }
}

export async function cancelarEvento(
  userId: string,
  eventId: string,
  motivo: string,
  options: { notificar: boolean; incluirMotivo: boolean },
): Promise<number> {
  const db = await loadDb()
  const event = eventoGerivel(db, userId, eventId)
  if (event.status === 'cancelado') throw new Error('Este evento já foi cancelado.')
  if (event.status === 'concluido') throw new Error('Não podes cancelar um evento concluído.')
  if (!motivo.trim()) throw new Error('Indica o motivo do cancelamento.')

  event.status = 'cancelado'
  const recipients = options.notificar ? destinatarios(db, event.id) : []
  const detail = options.incluirMotivo ? ` — ${motivo.trim()}` : ''
  recipients.forEach((recipient) =>
    pushNotification(db, recipient, `Evento cancelado: ${event.title}${detail}`, 'evento', 'Alerta de evento', {
      type: 'event',
      id: event.id,
    }),
  )
  saveDb(db)
  return recipients.length
}

export type FiltroInscritos = 'todos' | 'confirmados' | 'check-in' | 'lista-espera'

export const FILTROS_INSCRITOS: { value: FiltroInscritos; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'confirmados', label: 'Confirmados' },
  { value: 'check-in', label: 'Check-in feito' },
  { value: 'lista-espera', label: 'Lista de espera' },
]

export function isFiltroInscritos(value: string | null): value is FiltroInscritos {
  return FILTROS_INSCRITOS.some((item) => item.value === value)
}

export type Inscrito = {
  registration: Registration
  user: StudentUser
  estado: 'confirmado' | 'check-in' | 'lista-espera' | 'pendente'
}

export function inscritosDoEvento(db: AppData, eventId: string): Inscrito[] {
  return db.registrations
    .filter((item) => item.eventId === eventId && ACTIVE.includes(item.status))
    .map((registration) => {
      const user = db.users.find((item) => item.id === registration.userId)
      const estado: Inscrito['estado'] =
        registration.status === 'lista-espera'
          ? 'lista-espera'
          : registration.status === 'pendente'
            ? 'pendente'
            : registration.attendance === 'presente'
              ? 'check-in'
              : 'confirmado'
      return { registration, user, estado }
    })
    .filter((row): row is Inscrito => row.user?.role === 'estudante')
    .sort((a, b) => toTime(a.registration.registeredAt) - toTime(b.registration.registeredAt))
}

export function filtrarInscritos(rows: Inscrito[], filtro: FiltroInscritos, query: string): Inscrito[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return rows.filter((row) => {
    if (filtro === 'confirmados' && row.estado !== 'confirmado') return false
    if (filtro === 'check-in' && row.estado !== 'check-in') return false
    if (filtro === 'lista-espera' && row.estado !== 'lista-espera') return false
    if (terms.length === 0) return true
    const haystack = normalizeText(`${row.user.name} ${row.user.email} ${row.user.id}`)
    return terms.every((term) => haystack.includes(term))
  })
}

export function contarFiltros(rows: Inscrito[]): Record<FiltroInscritos, number> {
  return {
    todos: rows.length,
    confirmados: rows.filter((row) => row.estado === 'confirmado').length,
    'check-in': rows.filter((row) => row.estado === 'check-in').length,
    'lista-espera': rows.filter((row) => row.estado === 'lista-espera').length,
  }
}

export async function removerInscricao(userId: string, registrationId: string): Promise<Registration> {
  const db = await loadDb()
  const registration = db.registrations.find((item) => item.id === registrationId)
  if (!registration || !ACTIVE.includes(registration.status)) throw new Error('Esta inscrição já não está ativa.')
  const event = eventoGerivel(db, userId, registration.eventId)
  if (registration.certificate?.status === 'valido') throw new Error('Não podes remover quem já tem certificado emitido.')

  if (registration.status === 'lista-espera') event.waitlist = Math.max(0, event.waitlist - 1)
  else {
    event.registered = Math.max(0, (event.registered ?? 0) - 1)
    if (registration.status === 'pendente') event.pendingValidation = Math.max(0, event.pendingValidation - 1)
  }
  registration.status = 'cancelada'
  registration.attendance = null
  delete registration.checkInAt
  pushNotification(db, registration.userId, `Inscrição removida pelo organizador: ${event.title}`, 'inscricoes', 'Inscrições', {
    type: 'event',
    id: event.id,
  })
  saveDb(db)
  return registration
}

export async function promoverInscricao(userId: string, registrationId: string): Promise<Registration> {
  const db = await loadDb()
  const registration = db.registrations.find((item) => item.id === registrationId)
  if (!registration || registration.status !== 'lista-espera') throw new Error('Esta inscrição já não está em lista de espera.')
  const event = eventoGerivel(db, userId, registration.eventId)
  const taken = db.registrations.filter(
    (item) => item.eventId === event.id && (item.status === 'confirmada' || item.status === 'pendente'),
  ).length
  if (event.capacity !== null && taken >= event.capacity) throw new Error('Não há vagas livres. Aumenta a lotação primeiro.')

  registration.status = 'confirmada'
  event.waitlist = Math.max(0, event.waitlist - 1)
  event.registered = (event.registered ?? 0) + 1
  pushNotification(db, registration.userId, `Saíste da lista de espera: ${event.title}`, 'inscricoes', 'Inscrições', {
    type: 'event',
    id: event.id,
  })
  saveDb(db)
  return registration
}

const ESTADO_CSV: Record<Inscrito['estado'], string> = {
  confirmado: 'Confirmado',
  'check-in': 'Check-in feito',
  'lista-espera': 'Lista de espera',
  pendente: 'Por validar',
}

export function inscritosCsv(rows: Inscrito[]): string {
  const escape = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  const header = ['Nome', 'Email', 'Curso', 'Ano', 'Inscrição', 'Estado']
  const lines = rows.map((row) =>
    [
      row.user.name,
      row.user.email,
      row.user.course,
      `${row.user.year}.º ano`,
      `${formatDate(row.registration.registeredAt)} ${formatTime(row.registration.registeredAt)}`,
      ESTADO_CSV[row.estado],
    ]
      .map(escape)
      .join(';'),
  )
  return `﻿${[header.join(';'), ...lines].join('\n')}`
}
