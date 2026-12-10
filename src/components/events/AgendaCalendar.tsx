import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  DIAS_DA_SEMANA,
  contarEventosDoMes,
  mesVizinho,
  nomeDoMes,
  semanasDoMes,
} from '../../data/calendarioAgenda'
import type { AcademicEvent } from '../../types'
import { formatTime } from '../../utils/format'
import './AgendaCalendar.css'

/** `eventHref` dá o link de cada evento; `onMonthChange` recebe a chave `AAAA-MM`. */
export type AgendaCalendarProps = {
  year: number
  month: number
  events: AcademicEvent[]
  eventHref: (eventId: string) => string
  onMonthChange: (month: string) => void
}

/** Vista de calendário mensal da agenda, com os eventos de cada dia. */
function AgendaCalendar({ year, month, events, eventHref, onMonthChange }: AgendaCalendarProps) {
  // Grelha de semanas completas, com os eventos de cada dia.
  const weeks = semanasDoMes(year, month, events)
  const title = nomeDoMes(year, month)
  const count = contarEventosDoMes(year, month, events)

  return (
    <section className="agenda-calendar" aria-labelledby="agenda-calendar-title">
      <header className="agenda-calendar__header">
        <button
          type="button"
          className="agenda-calendar__nav"
          aria-label="Mês anterior"
          onClick={() => onMonthChange(mesVizinho(year, month, -1))}
        >
          <ChevronLeft size={14} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <h2 id="agenda-calendar-title" className="agenda-calendar__title" aria-live="polite">
          {title}
        </h2>
        <button
          type="button"
          className="agenda-calendar__nav"
          aria-label="Mês seguinte"
          onClick={() => onMonthChange(mesVizinho(year, month, 1))}
        >
          <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <p className="sr-only" role="status">
          {count === 1 ? '1 evento neste mês' : `${count} eventos neste mês`}
        </p>
      </header>

      <table className="agenda-calendar__grid">
        <caption className="sr-only">Eventos de {title}</caption>
        <thead>
          <tr>
            {DIAS_DA_SEMANA.map((day) => (
              <th key={day} scope="col" className="agenda-calendar__weekday">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].key}>
              {week.map((day) => (
                <td
                  key={day.key}
                  className={[
                    'agenda-calendar__day',
                    day.inMonth ? null : 'agenda-calendar__day--outside',
                    day.today ? 'agenda-calendar__day--today' : null,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className="agenda-calendar__number" aria-current={day.today ? 'date' : undefined}>
                    {day.day}
                  </span>
                  {day.events.length > 0 && (
                    <ul className="agenda-calendar__events">
                      {day.events.map((event) => (
                        <li key={event.id}>
                          <Link to={eventHref(event.id)} className="agenda-calendar__event" title={event.title}>
                            {formatTime(event.date)} · {event.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default AgendaCalendar
