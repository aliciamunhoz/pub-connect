import { useParams } from 'react-router-dom'
import EventDetailView from '../../components/events/EventDetailView'
import RegistrationDialog from '../../components/events/RegistrationDialog'
import { useEventRegistration } from '../../components/events/useEventRegistration'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventoParaEstudante, isFull, occupancy } from '../../data/agenda'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { RegistrationStatus } from '../../types'
import { downloadIcs } from '../../utils/calendar'
import { joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'

/** Estados que contam como inscrição ativa. */
const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

/** Detalhe de um evento para o estudante, com inscrição, cancelamento, calendário e partilha. */
function EventDetailPage() {
  const { eventId = '' } = useParams()
  const toast = useToast()
  const { user } = useSession()
  const { db, error } = useDb()
  const registrationFlow = useEventRegistration(user?.id)
  // Rascunhos e eventos pendentes não são visíveis para estudantes (dão 404).
  const event = db ? eventoParaEstudante(db, eventId) : null
  useDocumentTitle(event?.title ?? (db ? 'Página não encontrada' : 'Detalhe do evento'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="event-detail__muted">Não foi possível carregar o evento: {error}</p>
  if (!db || !user) return <p className="event-detail__muted">A carregar…</p>
  if (!event) return <NotFoundPage />

  // Inscrição ativa do estudante neste evento (canceladas e recusadas não contam).
  const registration = db.registrations.find(
    (item) => item.userId === user.id && item.eventId === event.id && ACTIVE_STATUSES.includes(item.status),
  )
  const full = isFull(event)
  const isOpen = event.status === 'publicado'

  const addToCalendar = () => {
    // Descarrega um ficheiro .ics que o calendário do sistema abre.
    downloadIcs(event)
    toast.success('Evento adicionado ao teu calendário')
  }

  return (
    <EventDetailView
      db={db}
      event={event}
      back={{ to: '/estudante/agenda', label: 'Agenda académica' }}
      mapBase="/estudante/mapa"
      aside={
        <Card as="section" aria-labelledby="evento-inscricao">
          <div className="event-detail__card-head">
            <h2 id="evento-inscricao" className="event-detail__card-title">
              Inscrição
            </h2>
            {registration && (
              <Badge tone={REGISTRATION_STATUS[registration.status].tone}>{registrationLabel(registration.status)}</Badge>
            )}
          </div>

          {event.capacity === null ? (
            <p className="event-detail__strong">Entrada livre</p>
          ) : (
            <>
              <p className="event-detail__strong" id="evento-vagas">
                {event.capacityUnit === 'equipas' ? 'Equipas inscritas' : 'Vagas ocupadas'}: {event.registered ?? 0}/
                {event.capacity}
              </p>
              <div
                className="event-detail__progress"
                role="progressbar"
                aria-labelledby="evento-vagas"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={occupancy(event)}
              >
                <span style={{ width: `${occupancy(event)}%` }} />
              </div>
            </>
          )}

          <p className="event-detail__muted event-detail__small">
            {joinMeta(event.price, event.certificate && 'Certificado de participação incluído')}
          </p>

          {event.status === 'concluido' && <p className="event-detail__notice">Este evento já terminou.</p>}
          {event.status === 'cancelado' && <p className="event-detail__notice">Este evento foi cancelado.</p>}

          {isOpen && !registration && (
            <Button
              className="event-detail__button"
              disabled={registrationFlow.busyId === event.id}
              onClick={() => registrationFlow.register(event)}
            >
              {full ? 'Entrar na lista de espera' : 'Inscrever-me no evento'}
            </Button>
          )}
          {isOpen && (
            <Button variant="secondary" className="event-detail__button" onClick={addToCalendar}>
              Adicionar ao calendário
            </Button>
          )}
        </Card>
      }
    >
      <RegistrationDialog result={registrationFlow.result} onClose={registrationFlow.close} />
    </EventDetailView>
  )
}

export default EventDetailPage
