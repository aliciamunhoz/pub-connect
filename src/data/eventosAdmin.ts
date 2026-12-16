import type { AcademicEvent, AppData } from '../types'
import { toTime } from '../utils/format'
import { option, t } from '../i18n/translate'

/** Separadores da lista de eventos do administrador. */
export type SeparadorAdmin = 'todos' | 'publicados' | 'pendentes' | 'cancelados'

/** Rótulos dos separadores. */
export const SEPARADORES_ADMIN: { value: SeparadorAdmin; label: string }[] = [
  option('todos', 'adminEventos.sepTodos'),
  option('publicados', 'adminEventos.sepPublicados'),
  option('pendentes', 'adminEventos.sepPendentes'),
  option('cancelados', 'adminEventos.sepCancelados'),
]

/** Estado de evento que cada separador mostra. */
const STATUS_BY_TAB: Record<Exclude<SeparadorAdmin, 'todos'>, AcademicEvent['status']> = {
  publicados: 'publicado',
  pendentes: 'pendente',
  cancelados: 'cancelado',
}

/** Valida o separador lido do URL. */
export function isSeparadorAdmin(value: string | null): value is SeparadorAdmin {
  return SEPARADORES_ADMIN.some((item) => item.value === value)
}

/**
 * Todos os eventos exceto rascunhos: primeiro os ativos (do mais próximo), depois os restantes (do mais recente).
 */
export function eventosDoAdmin(db: AppData, reference = Date.now()): AcademicEvent[] {
  // Os rascunhos dos organizadores não aparecem ao administrador.
  const visible = db.events.filter((event) => event.status !== 'rascunho')
  const isActive = (event: AcademicEvent) =>
    (event.status === 'publicado' || event.status === 'pendente') && toTime(event.date) >= reference
  // Ativos pela data mais próxima; os restantes pela mais recente.
  const active = visible.filter(isActive).sort((a, b) => toTime(a.date) - toTime(b.date))
  const others = visible.filter((event) => !isActive(event)).sort((a, b) => toTime(b.date) - toTime(a.date))
  return [...active, ...others]
}

/** Eventos do separador escolhido. */
export function porSeparadorAdmin(events: AcademicEvent[], tab: SeparadorAdmin): AcademicEvent[] {
  return tab === 'todos' ? events : events.filter((event) => event.status === STATUS_BY_TAB[tab])
}

/** Contagem de eventos em cada separador, para os números nas abas. */
export function contarSeparadoresAdmin(events: AcademicEvent[]): Record<SeparadorAdmin, number> {
  return {
    todos: events.length,
    publicados: porSeparadorAdmin(events, 'publicados').length,
    pendentes: porSeparadorAdmin(events, 'pendentes').length,
    cancelados: porSeparadorAdmin(events, 'cancelados').length,
  }
}

/** Texto curto de inscritos, ex.: "45/100" ou "12 · livre". */
export function inscritosLabel(event: AcademicEvent): string {
  const registered = event.registered ?? 0
  if (event.capacity === null) return t('adminEventos.livre', { count: registered })
  // Nas provas por equipas a capacidade conta equipas, não pessoas.
  if (event.capacityUnit === 'equipas') return t('adminEventos.equipas', { registered, capacity: event.capacity })
  return `${registered}/${event.capacity}`
}

/** Caminho de um evento no admin, com secção opcional. */
export function adminEventPath(eventId: string, suffix?: 'editar' | 'participantes'): string {
  // `encodeURIComponent` protege ids com carateres especiais no URL.
  const base = `/admin/eventos/${encodeURIComponent(eventId)}`
  return suffix ? `${base}/${suffix}` : base
}
