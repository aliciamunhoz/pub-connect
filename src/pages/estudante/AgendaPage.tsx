import { useSearchParams } from 'react-router-dom'
import EventCard from '../../components/events/EventCard'
import RegistrationDialog from '../../components/events/RegistrationDialog'
import { useEventRegistration } from '../../components/events/useEventRegistration'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { EVENT_FILTERS, eventosDaAgenda, filtrarEventos, isEventFilter, isFull } from '../../data/agenda'
import type { EventFilter } from '../../data/agenda'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentEventPath } from '../../routeTable'
import type { RegistrationStatus } from '../../types'
import './AgendaPage.css'

const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

function AgendaPage() {
  useDocumentTitle('Agenda Académica')
  const { user } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const registration = useEventRegistration(user?.id)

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

  if (error) return <p className="agenda__empty">Não foi possível carregar a agenda: {error}</p>
  if (!db || !user) return <p className="agenda__empty">A carregar…</p>

  const events = filtrarEventos(eventosDaAgenda(db), type, query)
  const registrations = new Map(
    db.registrations
      .filter((item) => item.userId === user.id && ACTIVE_STATUSES.includes(item.status))
      .map((item) => [item.eventId, item]),
  )
  const activeFilter = EVENT_FILTERS.find((item) => item.value === type)

  return (
    <div className="agenda">
      <header className="agenda__header">
        <h1 className="agenda__title">Agenda Académica</h1>
        <p className="agenda__subtitle">Workshops, palestras, jornadas, feiras de emprego, cultura e desporto</p>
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
          {events.map((event) => {
            const current = registrations.get(event.id)
            const full = isFull(event)
            return (
              <li key={event.id}>
                <EventCard
                  event={event}
                  href={studentEventPath(event.id)}
                  action={
                    current ? (
                      <Badge tone={REGISTRATION_STATUS[current.status].tone}>
                        {registrationLabel(current.status)}
                      </Badge>
                    ) : (
                      <Button
                        variant={full ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={registration.busyId === event.id}
                        aria-label={`${full ? 'Entrar na lista de espera de' : 'Inscrever-me em'} ${event.title}`}
                        onClick={() => registration.register(event)}
                      >
                        {full ? 'Lista de espera' : 'Inscrever-me'}
                      </Button>
                    )
                  }
                />
              </li>
            )
          })}
        </ul>
      )}

      <RegistrationDialog result={registration.result} onClose={registration.close} />
    </div>
  )
}

export default AgendaPage
