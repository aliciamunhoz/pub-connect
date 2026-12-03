import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EventDetailView from '../../components/events/EventDetailView'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import { EVENT_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { occupancy } from '../../data/agenda'
import { enviarLembrete, isOwnEvent } from '../../data/organizador'
import { eventoParaOrganizador } from '../../data/painelOrganizador'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentEventPath } from '../../routeTable'
import { formatDate, formatTime } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'

function OrganizerEventDetailPage() {
  const { eventId = '' } = useParams()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [sending, setSending] = useState(false)
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const event = db && user ? eventoParaOrganizador(db, user, eventId) : null
  useDocumentTitle(event?.title ?? (db ? 'Página não encontrada' : 'Detalhe do evento'))

  if (error) return <p className="event-detail__muted">Não foi possível carregar o evento: {error}</p>
  if (!db || !user) return <p className="event-detail__muted">A carregar…</p>
  if (!event) return <NotFoundPage />

  const own = isOwnEvent(user, event)
  const base = `/organizador/eventos/${encodeURIComponent(event.id)}`
  const shareUrl = `${window.location.origin}${studentEventPath(event.id)}`
  const shareText = `${event.title} · ${formatDate(event.date)} às ${formatTime(event.date)}`
  const status = EVENT_STATUS[event.status]

  const sendReminder = async () => {
    setSending(true)
    try {
      const count = await enviarLembrete(user.id, event.id)
      if (count === 0) toast.info('Ainda não há inscritos confirmados para lembrar.')
      else toast.success(count === 1 ? 'Lembrete enviado a 1 inscrito' : `Lembrete enviado a ${count} inscritos`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível enviar o lembrete.')
    } finally {
      setSending(false)
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success('Link copiado')
    } catch {
      toast.info(`Copia este link: ${shareUrl}`)
    }
  }

  return (
    <EventDetailView
      db={db}
      event={event}
      back={{ to: '/organizador/agenda', label: 'Agenda académica' }}
      mapBase="/organizador/mapa"
      statusBadge={<Badge tone={status.tone}>{status.label}</Badge>}
      aside={
        <>
          <Card as="section" aria-labelledby="evento-inscricoes">
            <h2 id="evento-inscricoes" className="event-detail__card-title">
              Inscrições
            </h2>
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
            <dl className="event-detail__stats">
              <div>
                <dt>Inscritos</dt>
                <dd>{event.registered ?? 0}</dd>
              </div>
              <div>
                <dt>Por validar</dt>
                <dd>{event.pendingValidation}</dd>
              </div>
              <div>
                <dt>Lista de espera</dt>
                <dd>{event.waitlist}</dd>
              </div>
            </dl>
            {own ? (
              <>
                <Link to={`${base}/participantes`} className="btn btn--primary btn--md event-detail__button">
                  Gerir participantes
                </Link>
                <Link to={`${base}/editar`} className="btn btn--secondary btn--md event-detail__button">
                  Editar evento
                </Link>
                {event.status === 'publicado' && (
                  <Button variant="link" className="event-detail__button" disabled={sending} onClick={sendReminder}>
                    Enviar lembrete aos inscritos
                  </Button>
                )}
              </>
            ) : (
              <p className="event-detail__notice">
                Este evento é organizado por {event.organizer}. Só a entidade organizadora pode gerir as inscrições.
              </p>
            )}
          </Card>

          {event.status === 'publicado' && (
            <Card as="section" aria-labelledby="evento-partilhar">
              <h2 id="evento-partilhar" className="event-detail__card-title">
                Partilhar
              </h2>
              <div className="event-detail__share">
                <Chip onClick={copyLink}>Copiar link</Chip>
                <a
                  className="chip chip--neutral chip--interactive"
                  href={`mailto:?subject=${encodeURIComponent(event.title)}&body=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`}
                >
                  Email
                </a>
                <a
                  className="chip chip--neutral chip--interactive"
                  href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp<span className="sr-only"> (abre numa nova janela)</span>
                </a>
              </div>
            </Card>
          )}
        </>
      }
    />
  )
}

export default OrganizerEventDetailPage
