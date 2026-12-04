import type { AcademicEvent, AppData } from '../types'
import { toTime } from '../utils/format'

export type SeparadorAdmin = 'todos' | 'publicados' | 'pendentes' | 'cancelados'

export const SEPARADORES_ADMIN: { value: SeparadorAdmin; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'publicados', label: 'Publicados' },
  { value: 'pendentes', label: 'A aguardar aprovação' },
  { value: 'cancelados', label: 'Cancelados' },
]

const STATUS_BY_TAB: Record<Exclude<SeparadorAdmin, 'todos'>, AcademicEvent['status']> = {
  publicados: 'publicado',
  pendentes: 'pendente',
  cancelados: 'cancelado',
}

export function isSeparadorAdmin(value: string | null): value is SeparadorAdmin {
  return SEPARADORES_ADMIN.some((item) => item.value === value)
}

export function eventosDoAdmin(db: AppData, reference = Date.now()): AcademicEvent[] {
  const visible = db.events.filter((event) => event.status !== 'rascunho')
  const isActive = (event: AcademicEvent) =>
    (event.status === 'publicado' || event.status === 'pendente') && toTime(event.date) >= reference
  const active = visible.filter(isActive).sort((a, b) => toTime(a.date) - toTime(b.date))
  const others = visible.filter((event) => !isActive(event)).sort((a, b) => toTime(b.date) - toTime(a.date))
  return [...active, ...others]
}

export function porSeparadorAdmin(events: AcademicEvent[], tab: SeparadorAdmin): AcademicEvent[] {
  return tab === 'todos' ? events : events.filter((event) => event.status === STATUS_BY_TAB[tab])
}

export function contarSeparadoresAdmin(events: AcademicEvent[]): Record<SeparadorAdmin, number> {
  return {
    todos: events.length,
    publicados: porSeparadorAdmin(events, 'publicados').length,
    pendentes: porSeparadorAdmin(events, 'pendentes').length,
    cancelados: porSeparadorAdmin(events, 'cancelados').length,
  }
}

export function inscritosLabel(event: AcademicEvent): string {
  const registered = event.registered ?? 0
  if (event.capacity === null) return `${registered} · livre`
  return `${registered}/${event.capacity}${event.capacityUnit === 'equipas' ? ' equipas' : ''}`
}

export function adminEventPath(eventId: string, suffix?: 'editar' | 'participantes'): string {
  const base = `/admin/eventos/${encodeURIComponent(eventId)}`
  return suffix ? `${base}/${suffix}` : base
}
