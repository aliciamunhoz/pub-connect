import type { AcademicEvent } from '../types'
import { option, t, tc } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'
import type { EventFilter } from './agenda'

/** Como a agenda é mostrada: em lista ou em calendário mensal. */
export type VistaAgenda = 'lista' | 'calendario'

/** Opções do seletor lista/calendário (rótulos no idioma atual). */
export const VISTAS_AGENDA: { value: VistaAgenda; label: string }[] = [
  option('lista', 'agenda.vistaLista'),
  option('calendario', 'agenda.vistaCalendario'),
]

/** Chaves dos dias no cabeçalho do calendário; a semana começa à segunda-feira. */
const DIAS_DA_SEMANA: MessageKey[] = [
  'semana.segunda',
  'semana.terca',
  'semana.quarta',
  'semana.quinta',
  'semana.sexta',
  'semana.sabado',
  'semana.domingo',
]

/** Dias da semana do cabeçalho do calendário, no idioma atual. */
export function diasDaSemana(): string[] {
  return DIAS_DA_SEMANA.map((key) => t(key))
}

/** Uma célula do calendário: o dia, se pertence ao mês mostrado, se é hoje e os eventos desse dia. */
export type DiaDoCalendario = {
  key: string
  day: number
  inMonth: boolean
  today: boolean
  events: AcademicEvent[]
}

/** Valida a vista lida do URL. */
export function isVistaAgenda(value: string | null): value is VistaAgenda {
  return value === 'lista' || value === 'calendario'
}

/** Subtítulo da agenda: nº de resultados quando há pesquisa, o tipo quando há filtro, ou o texto por defeito. */
export function subtituloDaAgenda(type: EventFilter, query: string, count: number, fallback: string): string {
  const text = query.trim()
  if (text) return tc(count, 'agenda.resultados.um', 'agenda.resultados.varios', { query: text })
  if (type !== 'todos') return t(`agenda.explorar.${type}`)
  return fallback
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Chave `AAAA-MM-DD` de uma data, igual ao início de `event.date`. */
function chaveDoDia(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Chave `AAAA-MM` usada no parâmetro `mes` do URL. */
export function chaveDoMes(year: number, month: number): string {
  return `${year}-${pad(month + 1)}`
}

/** Mês a mostrar: o do URL se for válido, senão o do primeiro evento, senão o mês atual. */
export function mesDoCalendario(param: string | null, events: AcademicEvent[], reference = new Date()): { year: number; month: number } {
  const match = param?.match(/^(\d{4})-(\d{2})$/)
  if (match) {
    const month = Number(match[2]) - 1
    if (month >= 0 && month <= 11) return { year: Number(match[1]), month }
  }
  const first = events[0]
  if (first) {
    const [year, month] = first.date.slice(0, 7).split('-').map(Number)
    return { year, month: month - 1 }
  }
  return { year: reference.getFullYear(), month: reference.getMonth() }
}

/** Chave do mês anterior (`delta` = -1) ou seguinte (`delta` = 1). */
export function mesVizinho(year: number, month: number, delta: number): string {
  const date = new Date(year, month + delta, 1)
  return chaveDoMes(date.getFullYear(), date.getMonth())
}

/** Nome do mês por extenso no idioma atual, ex.: "Março de 2027" ou "March 2027". */
export function nomeDoMes(year: number, month: number): string {
  // As chaves `mes.0` a `mes.11` seguem a numeração de `Date.getMonth()`.
  return t('agenda.nomeMes', { month: t(`mes.${month}` as MessageKey), year })
}

/**
 * Grelha do calendário: semanas de segunda a domingo, incluindo os dias dos meses vizinhos para completar as linhas.
 */
export function semanasDoMes(year: number, month: number, events: AcademicEvent[], reference = new Date()): DiaDoCalendario[][] {
  // Agrupa os eventos por dia uma só vez, em vez de filtrar para cada célula.
  const byDay = new Map<string, AcademicEvent[]>()
  for (const event of events) {
    const key = event.date.slice(0, 10)
    byDay.set(key, [...(byDay.get(key) ?? []), event])
  }
  const todayKey = chaveDoDia(reference)
  const first = new Date(year, month, 1)
  // `getDay()` começa ao domingo; isto converte para semanas a começar à segunda.
  const offset = (first.getDay() + 6) % 7
  // Primeira célula: a segunda-feira da semana do dia 1 (pode ser do mês anterior).
  const start = new Date(year, month, 1 - offset)
  const last = new Date(year, month + 1, 0)
  const totalDays = offset + last.getDate()
  const weeks = Math.ceil(totalDays / 7)

  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + weekday)
      const key = chaveDoDia(date)
      return {
        key,
        day: date.getDate(),
        inMonth: date.getMonth() === month,
        today: key === todayKey,
        events: byDay.get(key) ?? [],
      }
    }),
  )
}

/** Número de eventos num mês. */
export function contarEventosDoMes(year: number, month: number, events: AcademicEvent[]): number {
  const prefix = chaveDoMes(year, month)
  return events.filter((event) => event.date.startsWith(prefix)).length
}
