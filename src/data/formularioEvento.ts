import type { AcademicEvent, AppData, EventType } from '../types'
import { EVENT_TYPE_LABELS } from './utils'

export type EventoForm = {
  title: string
  type: EventType | ''
  capacity: string
  date: string
  start: string
  end: string
  locationId: string
  description: string
  requiresValidation: boolean
  certificate: boolean
  reminder24h: boolean
}

export type CampoEvento = 'title' | 'type' | 'capacity' | 'date' | 'start' | 'end' | 'locationId' | 'description'

export type ErrosEvento = Partial<Record<CampoEvento, string>>

export const CAMPOS_EVENTO: CampoEvento[] = [
  'title',
  'type',
  'capacity',
  'date',
  'start',
  'end',
  'locationId',
  'description',
]

export const CAMPOS_RASCUNHO: CampoEvento[] = ['title', 'type', 'date']

export const EVENT_TYPE_OPTIONS = (Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((value) => ({
  value,
  label: EVENT_TYPE_LABELS[value],
}))

const BOOKING_STATUS: AcademicEvent['status'][] = ['publicado', 'pendente']

export function formularioVazio(locationId = ''): EventoForm {
  return {
    title: '',
    type: '',
    capacity: '',
    date: '',
    start: '',
    end: '',
    locationId,
    description: '',
    requiresValidation: true,
    certificate: true,
    reminder24h: true,
  }
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function hojeLocal(reference = new Date()) {
  return {
    date: `${reference.getFullYear()}-${pad(reference.getMonth() + 1)}-${pad(reference.getDate())}`,
    time: `${pad(reference.getHours())}:${pad(reference.getMinutes())}`,
  }
}

export function conflitoDeLocal(db: AppData, form: EventoForm): AcademicEvent | null {
  if (!form.locationId || !form.date) return null
  return (
    db.events.find(
      (event) =>
        event.locationId === form.locationId &&
        BOOKING_STATUS.includes(event.status) &&
        event.date.slice(0, 10) === form.date,
    ) ?? null
  )
}

export function validarEvento(db: AppData, form: EventoForm, reference = new Date()): ErrosEvento {
  const errors: ErrosEvento = {}
  const today = hojeLocal(reference)

  if (!form.title.trim()) errors.title = 'Erro: indica o título do evento'
  else if (form.title.trim().length < 3) errors.title = 'Erro: o título tem de ter pelo menos 3 caracteres'

  if (!form.type) errors.type = 'Erro: seleciona o tipo de evento'

  const capacity = Number(form.capacity)
  if (!form.capacity.trim()) errors.capacity = 'Erro: indica a capacidade'
  else if (!Number.isInteger(capacity) || capacity <= 0) errors.capacity = 'Erro: a capacidade tem de ser um número inteiro positivo'

  if (!form.date) errors.date = 'Erro: indica a data do evento'
  else if (form.date < today.date) errors.date = 'Erro: a data não pode ser anterior a hoje'

  if (!form.start) errors.start = 'Erro: indica a hora de início'
  else if (form.date === today.date && form.start < today.time) errors.start = 'Erro: a hora de início já passou'

  if (!form.end) errors.end = 'Erro: indica a hora de fim'
  else if (form.start && form.end <= form.start) errors.end = 'Erro: o fim tem de ser depois do início'

  if (!form.locationId) errors.locationId = 'Erro: seleciona o local'
  else {
    const conflict = conflitoDeLocal(db, form)
    if (conflict) errors.locationId = `Erro: o local já está reservado nesse dia (${conflict.title})`
  }

  if (!form.description.trim()) errors.description = 'Erro: descreve o evento'

  return errors
}

export function checklistEvento(errors: ErrosEvento, hasCover: boolean) {
  return [
    { id: 'titulo', label: 'Título e tipo', done: !errors.title && !errors.type },
    { id: 'data', label: 'Data válida', done: !errors.date && !errors.start && !errors.end },
    { id: 'local', label: 'Local disponível', done: !errors.locationId },
    { id: 'descricao', label: 'Descrição', done: !errors.description },
    { id: 'capa', label: 'Imagem de capa', done: hasCover },
  ]
}

export function formularioDoEvento(event: AcademicEvent): EventoForm {
  return {
    title: event.title,
    type: event.type,
    capacity: event.capacity === null ? '' : String(event.capacity),
    date: event.date.slice(0, 10),
    start: event.date.slice(11, 16),
    end: event.endTime ?? '',
    locationId: event.locationId ?? '',
    description: event.description,
    requiresValidation: event.requiresValidation ?? true,
    certificate: event.certificate,
    reminder24h: event.reminder24h ?? true,
  }
}
