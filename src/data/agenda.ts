import type { AcademicEvent, AppData, EventType } from '../types'
import { option, t } from '../i18n/translate'
import { toTime } from '../utils/format'

/** Filtro por tipo de evento na agenda; `todos` mostra tudo. */
export type EventFilter = EventType | 'todos'

/** Chips de filtro da agenda académica (rótulos traduzidos no idioma atual). */
export const EVENT_FILTERS: { value: EventFilter; label: string }[] = [
  option('todos', 'agenda.filtroTodos'),
  option('workshop', 'agenda.filtroWorkshop'),
  option('palestra', 'agenda.filtroPalestra'),
  option('jornada', 'agenda.filtroJornada'),
  option('feira-emprego', 'agenda.filtroFeira'),
  option('cultural', 'agenda.filtroCultural'),
  option('desportiva', 'agenda.filtroDesportiva'),
]

/** Valida o filtro lido do URL. */
export function isEventFilter(value: string | null): value is EventFilter {
  return EVENT_FILTERS.some((item) => item.value === value)
}

/** Texto em minúsculas e sem acentos, para pesquisas que ignoram acentuação. */
export function normalizeText(value: string): string {
  // Separa as letras dos acentos (NFD) e remove os acentos, para "sessão" encontrar "sessao".
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** Eventos publicados a partir de agora, do mais próximo para o mais distante. */
export function eventosDaAgenda(db: AppData, reference = Date.now()): AcademicEvent[] {
  // Só eventos publicados e ainda por acontecer, por ordem de data.
  return db.events
    .filter((event) => event.status === 'publicado' && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
}

/**
 * Filtra por tipo e pesquisa em título, tipo, local, organizador, descrição e interesses. Todas as palavras têm de aparecer.
 */
export function filtrarEventos(events: AcademicEvent[], type: EventFilter, query: string): AcademicEvent[] {
  // Cada palavra da pesquisa tem de aparecer em algum dos campos do evento.
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return events.filter((event) => {
    if (type !== 'todos' && event.type !== type) return false
    // Sem pesquisa, basta passar no filtro de tipo.
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [event.title, event.typeLabel, event.location, event.organizer, event.description, ...(event.interests ?? [])]
        .filter(Boolean)
        .join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}

/** Texto das vagas no idioma atual, ex.: "Vagas: 45/100" ou "Entrada livre". */
export function capacityLabel(event: AcademicEvent): string {
  // Capacidade `null` significa evento sem limite de vagas.
  if (event.capacity === null) return t('evento.entradaLivre')
  const vars = { registered: event.registered ?? 0, capacity: event.capacity }
  return t(event.capacityUnit === 'equipas' ? 'evento.vagasEquipas' : 'evento.vagas', vars)
}

/** Indica se o evento já não tem vagas. */
export function isFull(event: AcademicEvent): boolean {
  return event.capacity !== null && (event.registered ?? 0) >= event.capacity
}

/** Estados de evento que o estudante pode abrir (rascunhos e pendentes ficam escondidos). */
const STUDENT_VISIBLE: AcademicEvent['status'][] = ['publicado', 'concluido', 'cancelado']

/** Devolve o evento só se o estudante o puder ver. */
export function eventoParaEstudante(db: AppData, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  return event && STUDENT_VISIBLE.includes(event.status) ? event : null
}

/** Percentagem de ocupação (0 a 100). */
export function occupancy(event: AcademicEvent): number {
  if (!event.capacity) return 0
  // Limitado a 100%, mesmo que haja mais inscritos do que vagas.
  return Math.min(100, Math.round(((event.registered ?? 0) / event.capacity) * 100))
}

/** Nome do local do evento, com alternativa quando ainda não está definido. */
export function eventLocationName(db: AppData, event: AcademicEvent): string {
  const location = db.locations.find((item) => item.id === event.locationId)
  // Prefere o texto guardado no evento; se não houver, usa o nome do local do mapa.
  return event.location ?? location?.name ?? t('comum.localADefinir')
}
