import type { AcademicEvent, AppData, EventType } from '../types'
import { toTime } from '../utils/format'

export type EventFilter = EventType | 'todos'

export const EVENT_FILTERS: { value: EventFilter; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'workshop', label: 'Workshops' },
  { value: 'palestra', label: 'Palestras' },
  { value: 'jornada', label: 'Jornadas científicas' },
  { value: 'feira-emprego', label: 'Feiras de emprego' },
  { value: 'cultural', label: 'Culturais' },
  { value: 'desportiva', label: 'Desportivas' },
]

export function isEventFilter(value: string | null): value is EventFilter {
  return EVENT_FILTERS.some((item) => item.value === value)
}

export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

export function eventosDaAgenda(db: AppData, reference = Date.now()): AcademicEvent[] {
  return db.events
    .filter((event) => event.status === 'publicado' && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
}

export function filtrarEventos(events: AcademicEvent[], type: EventFilter, query: string): AcademicEvent[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return events.filter((event) => {
    if (type !== 'todos' && event.type !== type) return false
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [event.title, event.typeLabel, event.location, event.organizer, event.description, ...(event.interests ?? [])]
        .filter(Boolean)
        .join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}

export function capacityLabel(event: AcademicEvent): string {
  if (event.capacity === null) return 'Entrada livre'
  const unit = event.capacityUnit === 'equipas' ? ' equipas' : ''
  return `Vagas: ${event.registered ?? 0}/${event.capacity}${unit}`
}

export function isFull(event: AcademicEvent): boolean {
  return event.capacity !== null && (event.registered ?? 0) >= event.capacity
}

const STUDENT_VISIBLE: AcademicEvent['status'][] = ['publicado', 'concluido', 'cancelado']

export function eventoParaEstudante(db: AppData, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  return event && STUDENT_VISIBLE.includes(event.status) ? event : null
}

export function occupancy(event: AcademicEvent): number {
  if (!event.capacity) return 0
  return Math.min(100, Math.round(((event.registered ?? 0) / event.capacity) * 100))
}

export function eventLocationName(db: AppData, event: AcademicEvent): string {
  const location = db.locations.find((item) => item.id === event.locationId)
  return event.location ?? location?.name ?? 'Local a definir'
}
