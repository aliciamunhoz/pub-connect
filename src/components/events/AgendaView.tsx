import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import Button from '../ui/Button'
import Chip from '../ui/Chip'
import SearchField from '../ui/SearchField'
import SegmentedControl from '../ui/SegmentedControl'
import { EVENT_FILTERS, eventosDaAgenda, filtrarEventos, isEventFilter } from '../../data/agenda'
import type { EventFilter } from '../../data/agenda'
import { VISTAS_AGENDA, isVistaAgenda, mesDoCalendario, subtituloDaAgenda } from '../../data/calendarioAgenda'
import type { VistaAgenda } from '../../data/calendarioAgenda'
import type { AcademicEvent, AppData } from '../../types'
import AgendaCalendar from './AgendaCalendar'
import EventCard from './EventCard'
import './AgendaView.css'

/** Props da agenda partilhada entre perfis. */
export type AgendaViewProps = {
  db: AppData
  subtitle: string
  headerActions?: ReactNode
  eventHref: (eventId: string) => string
  renderAction: (event: AcademicEvent) => ReactNode
  calendar?: boolean
  contextualSubtitle?: boolean
  children?: ReactNode
}

/** Agenda académica com pesquisa, filtros por tipo e vista em lista ou calendário. O estado fica no URL. */
function AgendaView({
  db,
  subtitle,
  headerActions,
  eventHref,
  renderAction,
  calendar = false,
  contextualSubtitle = false,
  children,
}: AgendaViewProps) {
  const [params, setParams] = useSearchParams()

  // Filtros e vista vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const type: EventFilter = isEventFilter(typeParam) ? typeParam : 'todos'
  const query = params.get('q') ?? ''
  const viewParam = params.get('vista')
  // A vista de calendário só existe quando `calendar` está ativo.
  const view: VistaAgenda = calendar && isVistaAgenda(viewParam) ? viewParam : 'lista'

  const updateParams = (next: { tipo?: EventFilter; q?: string; vista?: VistaAgenda; mes?: string }) => {
    const merged = new URLSearchParams(params)
    const nextType = next.tipo ?? type
    const nextQuery = next.q ?? query
    const nextView = next.vista ?? view
    // Valores por defeito saem do URL, para o manter limpo.
    if (nextType === 'todos') merged.delete('tipo')
    else merged.set('tipo', nextType)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    // Voltar à lista esquece o mês do calendário.
    if (nextView === 'lista') {
      merged.delete('vista')
      merged.delete('mes')
    } else {
      merged.set('vista', nextView)
    }
    if (next.mes) merged.set('mes', next.mes)
    // Pesquisa e filtros substituem a entrada do histórico; mudar de mês ou de vista cria uma nova.
    setParams(merged, { replace: next.mes === undefined && next.vista === undefined })
  }

  const events = filtrarEventos(eventosDaAgenda(db), type, query)
  const activeFilter = EVENT_FILTERS.find((item) => item.value === type)
  const shownSubtitle = contextualSubtitle ? subtituloDaAgenda(type, query, events.length, subtitle) : subtitle
  // Mês do URL ou, se não houver, o do primeiro evento filtrado.
  const month = mesDoCalendario(params.get('mes'), events)

  return (
    <div className="agenda">
      <header className="agenda__header">
        <div className="agenda__heading">
          <h1 className="agenda__title">Agenda Académica</h1>
          <p className="agenda__subtitle">{shownSubtitle}</p>
        </div>
        {(calendar || headerActions) && (
          <div className="agenda__actions">
            {calendar && (
              <SegmentedControl
                label="Vista da agenda"
                options={VISTAS_AGENDA}
                value={view}
                onChange={(value) => updateParams({ vista: value })}
              />
            )}
            {headerActions}
          </div>
        )}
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

      {view === 'calendario' ? (
        <AgendaCalendar
          year={month.year}
          month={month.month}
          events={events}
          eventHref={eventHref}
          onMonthChange={(value) => updateParams({ mes: value })}
        />
      ) : events.length === 0 ? (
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
