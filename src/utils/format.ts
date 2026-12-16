import { getCurrentLanguage, t } from '../i18n/translate'
import type { Language } from '../types'

const pad = (value: number) => String(value).padStart(2, '0')

/** Converte `AAAA-MM-DDTHH:MM` numa data local, sem conversões de fuso horário. */
function parseLocal(value: string): Date {
  // Interpreta a data à mão; `new Date('AAAA-MM-DD')` usaria UTC e podia mudar o dia.
  const [datePart, timePart = '00:00'] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hours, minutes] = timePart.split(':').map(Number)
  return new Date(year, month - 1, day, hours, minutes)
}

/** Timestamp em milissegundos, útil para ordenar e comparar datas. */
export function toTime(value: string): number {
  return parseLocal(value).getTime()
}

/** Data no formato `DD/MM/AAAA`. */
export function formatDate(value: string): string {
  const date = parseLocal(value)
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** Data no formato `DD/MM`. */
export function formatShortDate(value: string): string {
  const date = parseLocal(value)
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}

/** Dias da semana abreviados em cada idioma, a começar no domingo (como `Date.getDay()`). */
const WEEKDAYS: Record<Language, string[]> = {
  pt: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
}

/** Data com o dia da semana abreviado no idioma atual, ex.: `Seg, 15/03` ou `Mon, 15/03`. */
export function formatWeekdayDate(value: string): string {
  const date = parseLocal(value)
  return `${WEEKDAYS[getCurrentLanguage()][date.getDay()]}, ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}

/** Hora no formato `HH:MM`. */
export function formatTime(value: string): string {
  const date = parseLocal(value)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Data relativa no idioma atual ("há 5 min", "ontem", "há 3 dias"); a partir de uma semana mostra a data. */
export function formatRelative(value: string, reference: Date = new Date()): string {
  const date = parseLocal(value)
  const minutes = Math.round((reference.getTime() - date.getTime()) / 60000)
  if (minutes < 1) return t('data.agora')
  // Menos de uma hora: em minutos.
  if (minutes < 60) return t('data.haMinutos', { count: minutes })
  const startOfToday = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate()).getTime()
  // Dias de calendário desde a data, contados a partir da meia-noite de hoje.
  const dayDiff = Math.ceil((startOfToday - date.getTime()) / 86400000)
  // Ainda hoje: em horas.
  if (dayDiff <= 0) return t('data.haHoras', { count: Math.floor(minutes / 60) })
  if (dayDiff === 1) return t('data.ontem')
  if (dayDiff < 7) return t('data.haDias', { count: dayDiff })
  return formatDate(value)
}

/** Junta partes de texto com ` · `, ignorando as vazias. */
export function joinMeta(...parts: (string | null | undefined | false)[]): string {
  return parts.filter(Boolean).join(' · ')
}

/** Nomes dos meses em cada idioma (em português vão em minúscula, como se escreve). */
const MONTHS: Record<Language, string[]> = {
  pt: [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
}

/** Data por extenso no idioma atual, ex.: `15 de março de 2027` ou `15 March 2027`. */
export function formatLongDate(value: string): string {
  const date = parseLocal(value)
  const language = getCurrentLanguage()
  const month = MONTHS[language][date.getMonth()]
  // Em inglês (britânico) não há "de": dia, mês e ano.
  if (language === 'en') return `${date.getDate()} ${month} ${date.getFullYear()}`
  return `${date.getDate()} de ${month} de ${date.getFullYear()}`
}

/** Número com separador de milhares do idioma atual (ex.: `1 234` em português, `1,234` em inglês). */
export function formatNumber(value: number): string {
  return value.toLocaleString(getCurrentLanguage() === 'pt' ? 'pt-PT' : 'en-GB')
}

/** Tamanho de ficheiro legível (B, KB, MB). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  const size = (bytes / (1024 * 1024)).toFixed(1)
  // Vírgula decimal em português; em inglês fica o ponto.
  return `${getCurrentLanguage() === 'pt' ? size.replace('.', ',') : size} MB`
}

/** Meses abreviados em maiúsculas, para os cartões com a data em destaque. */
const SHORT_MONTHS: Record<Language, string[]> = {
  pt: ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
}

/** Dia e mês separados (no idioma atual), para os cartões com a data em destaque. */
export function dateParts(value: string) {
  const date = parseLocal(value)
  const month = SHORT_MONTHS[getCurrentLanguage()][date.getMonth()]
  return {
    day: String(date.getDate()),
    month,
    label: `${date.getDate()} ${month.charAt(0)}${month.slice(1).toLowerCase()} ${date.getFullYear()}`,
  }
}
