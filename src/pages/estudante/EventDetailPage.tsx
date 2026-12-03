import { useState } from 'react'
import { Image } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import { EVENT_TYPE_TONE, REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventoParaEstudante, isFull, occupancy } from '../../data/agenda'
import { inscrever } from '../../data/estudante'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { RegistrationStatus } from '../../types'
import { downloadIcs } from '../../utils/calendar'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './EventDetailPage.css'

const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

function EventDetailPage() {
  const { eventId = '' } = useParams()
  const toast = useToast()
  const { user } = useSession()
  const { db, error } = useDb()
  const [busy, setBusy] = useState(false)
  const event = db ? eventoParaEstudante(db, eventId) : null
  useDocumentTitle(event?.title ?? (db ? 'Página não encontrada' : 'Detalhe do evento'))

  if (error) return <p className="event-detail__muted">Não foi possível carregar o evento: {error}</p>
  if (!db || !user) return <p className="event-detail__muted">A carregar…</p>
  if (!event) return <NotFoundPage />

  const registration = db.registrations.find(
    (item) => item.userId === user.id && item.eventId === event.id && ACTIVE_STATUSES.includes(item.status),
  )
  const location = db.locations.find((item) => item.id === event.locationId)
  const locationName = event.location ?? location?.name ?? 'Local a definir'
  const mapHref = event.locationId ? `/estudante/mapa?local=${encodeURIComponent(event.locationId)}` : '/estudante/mapa'
  const full = isFull(event)
  const isOpen = event.status === 'publicado'

  const register = async () => {
    setBusy(true)
    try {
      const result = await inscrever(user.id, event.id)
      toast.success(
        result.status === 'lista-espera' ? `Ficaste em lista de espera para ${event.title}` : 'Inscrição confirmada!',
      )
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível concluir a inscrição.')
    } finally {
      setBusy(false)
    }
  }

  const addToCalendar = () => {
    downloadIcs(event)
    toast.info('Evento adicionado ao calendário')
  }

  return (
    <div className="event-detail">
      <nav className="event-detail__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/estudante/agenda">Agenda académica</Link>
          </li>
          <li aria-current="page">{event.title}</li>
        </ol>
      </nav>

      <div className="event-detail__layout">
        <div className="event-detail__main">
          <div className="event-detail__cover" aria-hidden="true">
            <Image size={28} strokeWidth={2} />
            <span>Imagem / cartaz do evento</span>
          </div>

          <div className="event-detail__chips">
            <Chip tone={EVENT_TYPE_TONE[event.type]}>{event.typeLabel}</Chip>
            {event.status === 'concluido' && <Chip tone="neutral">Concluído</Chip>}
            {event.status === 'cancelado' && <Chip tone="warning">Cancelado</Chip>}
          </div>

          <h1 className="event-detail__title">{event.title}</h1>

          <dl className="event-detail__facts">
            <div>
              <dt>Data e hora</dt>
              <dd>{joinMeta(formatDate(event.date), formatTime(event.date))}</dd>
            </div>
            <div>
              <dt>Local</dt>
              <dd>{locationName}</dd>
            </div>
            <div>
              <dt>Organizador</dt>
              <dd>{event.organizer}</dd>
            </div>
          </dl>

          <Card as="section" aria-labelledby="evento-sobre">
            <h2 id="evento-sobre" className="event-detail__card-title">
              Sobre o evento
            </h2>
            <p className="event-detail__muted">{event.description || 'A descrição será divulgada em breve.'}</p>
          </Card>

          <Card as="section" aria-labelledby="evento-programa">
            <h2 id="evento-programa" className="event-detail__card-title">
              Programa
            </h2>
            {event.program.length === 0 ? (
              <p className="event-detail__muted">O programa será divulgado em breve.</p>
            ) : (
              <ol className="event-detail__program">
                {event.program.map((item) => (
                  <li key={`${item.time}-${item.title}`}>
                    <time className="event-detail__program-time">{item.time}</time>
                    <span className="event-detail__program-title">{item.title}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <aside className="event-detail__aside">
          <Card as="section" aria-labelledby="evento-inscricao">
            <div className="event-detail__card-head">
              <h2 id="evento-inscricao" className="event-detail__card-title">
                Inscrição
              </h2>
              {registration && (
                <Badge tone={REGISTRATION_STATUS[registration.status].tone}>
                  {registrationLabel(registration.status)}
                </Badge>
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
              <Button className="event-detail__button" disabled={busy} onClick={register}>
                {full ? 'Entrar na lista de espera' : 'Inscrever-me no evento'}
              </Button>
            )}
            {isOpen && (
              <Button variant="secondary" className="event-detail__button" onClick={addToCalendar}>
                Adicionar ao calendário
              </Button>
            )}
          </Card>

          <Card as="section" aria-labelledby="evento-localizacao">
            <h2 id="evento-localizacao" className="event-detail__card-title">
              Localização
            </h2>
            <div className="event-detail__minimap" aria-hidden="true">
              <Image size={28} strokeWidth={2} />
              <span>Mini-mapa · {locationName}</span>
            </div>
            <Link to={mapHref} className="event-detail__link">
              Ver no mapa do campus
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  )
}

export default EventDetailPage
