import { Image } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import { EVENT_TYPE_TONE } from '../ui/status'
import { eventLocationName } from '../../data/agenda'
import type { AcademicEvent, AppData } from '../../types'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './EventDetailView.css'

/** Partes que mudam entre perfis: link de voltar, badge de estado, coluna lateral e conteúdo extra. */
export type EventDetailViewProps = {
  db: AppData
  event: AcademicEvent
  back: { to: string; label: string }
  mapBase: string
  statusBadge?: ReactNode
  aside: ReactNode
  children?: ReactNode
}

/** Página de detalhe de um evento, partilhada por estudante, organizador e administrador. */
function EventDetailView({ db, event, back, mapBase, statusBadge, aside, children }: EventDetailViewProps) {
  const locationName = eventLocationName(db, event)
  // Com local associado, o mapa abre já com esse local selecionado.
  const mapHref = event.locationId ? `${mapBase}?local=${encodeURIComponent(event.locationId)}` : mapBase

  return (
    <div className="event-detail">
      <nav className="event-detail__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to={back.to}>{back.label}</Link>
          </li>
          <li aria-current="page">{event.title}</li>
        </ol>
      </nav>

      <div className="event-detail__layout">
        <div className="event-detail__main">
          {event.cover ? (
            <img className="event-detail__cover event-detail__cover--image" src={event.cover.src} alt={event.cover.alt} />
          ) : (
            <div className="event-detail__cover" aria-hidden="true">
              <Image size={28} strokeWidth={2} />
              <span>Imagem / cartaz do evento</span>
            </div>
          )}

          <div className="event-detail__chips">
            <Chip tone={EVENT_TYPE_TONE[event.type]}>{event.typeLabel}</Chip>
            {statusBadge ?? (
              <>
                {event.status === 'concluido' && <Chip tone="neutral">Concluído</Chip>}
                {event.status === 'cancelado' && <Chip tone="warning">Cancelado</Chip>}
              </>
            )}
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
          {aside}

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

      {children}
    </div>
  )
}

export default EventDetailView
