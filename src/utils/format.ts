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

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Data com o dia da semana abreviado, ex.: `Seg, 15/03`. */
export function formatWeekdayDate(value: string): string {
  const date = parseLocal(value)
  return `${WEEKDAYS[date.getDay()]}, ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}

/** Hora no formato `HH:MM`. */
export function formatTime(value: string): string {
  const date = parseLocal(value)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Data relativa ("há 5 min", "ontem", "há 3 dias"); a partir de uma semana mostra a data. */
export function formatRelative(value: string, reference: Date = new Date()): string {
  const date = parseLocal(value)
  const minutes = Math.round((reference.getTime() - date.getTime()) / 60000)
  if (minutes < 1) return 'agora'
  // Menos de uma hora: em minutos.
  if (minutes < 60) return `há ${minutes} min`
  const startOfToday = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate()).getTime()
  // Dias de calendário desde a data, contados a partir da meia-noite de hoje.
  const dayDiff = Math.ceil((startOfToday - date.getTime()) / 86400000)
  // Ainda hoje: em horas.
  if (dayDiff <= 0) return `há ${Math.floor(minutes / 60)} h`
  if (dayDiff === 1) return 'ontem'
  if (dayDiff < 7) return `há ${dayDiff} dias`
  return formatDate(value)
}

/** Junta partes de texto com ` · `, ignorando as vazias. */
export function joinMeta(...parts: (string | null | undefined | false)[]): string {
  return parts.filter(Boolean).join(' · ')
}

const MONTHS = [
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
]

/** Data por extenso, ex.: `15 de março de 2027`. */
export function formatLongDate(value: string): string {
  const date = parseLocal(value)
  return `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`
}

/** Tamanho de ficheiro legível (B, KB, MB). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  // Vírgula decimal, como se escreve em português.
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

const SHORT_MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']

/** Dia e mês separados, para os cartões com a data em destaque. */
export function dateParts(value: string) {
  const date = parseLocal(value)
  const month = SHORT_MONTHS[date.getMonth()]
  return {
    day: String(date.getDate()),
    month,
    label: `${date.getDate()} ${month.charAt(0)}${month.slice(1).toLowerCase()} ${date.getFullYear()}`,
  }
}
