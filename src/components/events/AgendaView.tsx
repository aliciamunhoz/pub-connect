import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import Button from '../ui/Button'
import Chip from '../ui/Chip'
import SearchField from '../ui/SearchField'
import { EVENT_FILTERS, eventosDaAgenda, filtrarEventos, isEventFilter } from '../../data/agenda'
import type { EventFilter } from '../../data/agenda'
import type { AcademicEvent, AppData } from '../../types'
import EventCard from './EventCard'
import './AgendaView.css'

export type AgendaViewProps = {
  db: AppData
  subtitle: string
  headerActions?: ReactNode
  eventHref: (eventId: string) => string
  renderAction: (event: AcademicEvent) => ReactNode
  children?: ReactNode
}

function AgendaView({ db, subtitle, headerActions, eventHref, renderAction, children }: AgendaViewProps) {
  const [params, setParams] = useSearchParams()

  const typeParam = params.get('tipo')
  const type: EventFilter = isEventFilter(typeParam) ? typeParam : 'todos'
  const query = params.get('q') ?? ''

  const updateParams = (next: { tipo?: EventFilter; q?: string }) => {
    const merged = new URLSearchParams(params)
    const nextType = next.tipo ?? type
    const nextQuery = next.q ?? query
    if (nextType === 'todos') merged.delete('tipo')
    else merged.set('tipo', nextType)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  const events = filtrarEventos(eventosDaAgenda(db), type, query)
  const activeFilter = EVENT_FILTERS.find((item) => item.value === type)

  return (
    <div className="agenda">
      <header className="agenda__header">
        <div className="agenda__heading">
          <h1 className="agenda__title">Agenda Académica</h1>
          <p className="agenda__subtitle">{subtitle}</p>
        </div>
        {headerActions && <div className="agenda__actions">{headerActions}</div>}
      </header>

      <div className="agenda__filters">
        <SearchField
          className="agenda__search"
          label="Pesquisar eventos"
          placeholder="Pesquisar eventos…"
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="agenda__chips" role="group" aria-label="Filtrar por tipo de evento">
          {EVENT_FILTERS.map((filter) => (
            <Chip key={filter.value} active={type === filter.value} onClick={() => updateParams({ tipo: filter.value })}>
              {filter.label}
            </Chip>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status">
        {events.length === 1 ? '1 evento encontrado' : `${events.length} eventos encontrados`}
      </p>

      {events.length === 0 ? (
        <div className="agenda__empty-state">
          <p className="agenda__empty">
            {query
              ? `Nenhum evento corresponde a “${query}”${type !== 'todos' ? ` em ${activeFilter?.label}` : ''}.`
              : `Não há eventos do tipo “${activeFilter?.label}” agendados de momento.`}
          </p>
          <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
            Limpar filtros
          </Button>
        </div>
      ) : (
        <ul className="agenda__grid">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard event={event} href={eventHref(event.id)} action={renderAction(event)} />
            </li>
          ))}
        </ul>
      )}

      {children}
    </div>
  )
}

export default AgendaView
