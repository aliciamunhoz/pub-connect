import type { AcademicEvent } from '../types'
import type { EventFilter } from './agenda'

export type VistaAgenda = 'lista' | 'calendario'

export const VISTAS_AGENDA: { value: VistaAgenda; label: string }[] = [
  { value: 'lista', label: 'Lista' },
  { value: 'calendario', label: 'Calendário' },
]

export const DIAS_DA_SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const EXPLORAR: Record<Exclude<EventFilter, 'todos'>, string> = {
  workshop: 'os workshops',
  palestra: 'as palestras',
  jornada: 'as jornadas científicas',
  'feira-emprego': 'as feiras de emprego',
  cultural: 'os eventos culturais',
  desportiva: 'os eventos desportivos',
}

export type DiaDoCalendario = {
  key: string
  day: number
  inMonth: boolean
  today: boolean
  events: AcademicEvent[]
}

export function isVistaAgenda(value: string | null): value is VistaAgenda {
  return value === 'lista' || value === 'calendario'
}

export function subtituloDaAgenda(type: EventFilter, query: string, count: number, fallback: string): string {
  const text = query.trim()
  if (text) return count === 1 ? `1 resultado para “${text}”` : `${count} resultados para “${text}”`
  if (type !== 'todos') return `Explora ${EXPLORAR[type]} da UPB`
  return fallback
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function chaveDoDia(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function chaveDoMes(year: number, month: number): string {
  return `${year}-${pad(month + 1)}`
}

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

export function mesVizinho(year: number, month: number, delta: number): string {
  const date = new Date(year, month + delta, 1)
  return chaveDoMes(date.getFullYear(), date.getMonth())
}

export function nomeDoMes(year: number, month: number): string {
  return `${MESES[month]} de ${year}`
}

export function semanasDoMes(year: number, month: number, events: AcademicEvent[], reference = new Date()): DiaDoCalendario[][] {
  const byDay = new Map<string, AcademicEvent[]>()
  for (const event of events) {
    const key = event.date.slice(0, 10)
    byDay.set(key, [...(byDay.get(key) ?? []), event])
  }
  const todayKey = chaveDoDia(reference)
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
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

export function contarEventosDoMes(year: number, month: number, events: AcademicEvent[]): number {
  const prefix = chaveDoMes(year, month)
  return events.filter((event) => event.date.startsWith(prefix)).length
}
