import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  contarEventosDoMes,
  diasDaSemana,
  mesVizinho,
  nomeDoMes,
  semanasDoMes,
} from '../../data/calendarioAgenda'
import { useLanguage } from '../../context/useLanguage'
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
  const { t, tc } = useLanguage()
  const weeks = semanasDoMes(year, month, events)
  const title = nomeDoMes(year, month)
  const count = contarEventosDoMes(year, month, events)

  return (
    <section className="agenda-calendar" aria-labelledby="agenda-calendar-title">
      <header className="agenda-calendar__header">
        <button
          type="button"
          className="agenda-calendar__nav"
          aria-label={t('agenda.mesAnterior')}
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
          aria-label={t('agenda.mesSeguinte')}
          onClick={() => onMonthChange(mesVizinho(year, month, 1))}
        >
          <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <p className="sr-only" role="status">
          {tc(count, 'agenda.eventosMes.um', 'agenda.eventosMes.varios')}
        </p>
      </header>

      <table className="agenda-calendar__grid">
        <caption className="sr-only">{t('agenda.eventosDe', { month: title })}</caption>
        <thead>
          <tr>
            {diasDaSemana().map((day) => (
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
