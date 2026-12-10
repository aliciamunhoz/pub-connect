import type { AcademicEvent } from '../types'

const pad = (value: number) => String(value).padStart(2, '0')

/** Data no formato do iCalendar (`AAAAMMDDTHHMMSS`). */
function toIcsDate(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`
}

/** Escapa os carateres especiais do formato iCalendar. */
function escapeIcs(value: string): string {
  // No formato iCalendar, barras, `;`, `,` e quebras de linha têm de ser escapados.
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Converte `AAAA-MM-DDTHH:MM` numa data local (sem fuso horário). */
function parseLocal(value: string): Date {
  const [datePart, timePart = '00:00'] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hours, minutes] = timePart.split(':').map(Number)
  return new Date(year, month - 1, day, hours, minutes)
}

/** Gera o ficheiro `.ics` de um evento, para adicionar ao calendário. O evento fica sempre com 2 horas de duração. */
export function buildIcs(event: AcademicEvent): string {
  const start = parseLocal(event.date)
  // O evento não guarda a duração no calendário; assume 2 horas.
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UPB Connect//Agenda Académica//PT',
    'BEGIN:VEVENT',
    `UID:${event.id}@upb-connect`,
    `DTSTAMP:${toIcsDate(new Date())}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    event.location ? `LOCATION:${escapeIcs(event.location)}` : null,
    event.description ? `DESCRIPTION:${escapeIcs(event.description)}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean)
  // O formato exige quebras de linha CRLF.
  return lines.join('\r\n')
}

/** Descarrega o `.ics` de um evento. */
export function downloadIcs(event: AcademicEvent): void {
  const blob = new Blob([buildIcs(event)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${event.id}.ics`
  // Alguns browsers só descarregam se o link estiver no documento.
  document.body.append(link)
  link.click()
  link.remove()
  // Liberta a memória do ficheiro temporário.
  URL.revokeObjectURL(url)
}
