import { Image } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import { EVENT_TYPE_TONE } from '../ui/status'
import { eventLocationName } from '../../data/agenda'
import { useLanguage } from '../../context/useLanguage'
import { eventTypeLabel } from '../../i18n/labels'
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
  const { t } = useLanguage()
  const locationName = eventLocationName(db, event)
  // Com local associado, o mapa abre já com esse local selecionado.
  const mapHref = event.locationId ? `${mapBase}?local=${encodeURIComponent(event.locationId)}` : mapBase

  return (
    <div className="event-detail">
      <nav className="event-detail__breadcrumb" aria-label={t('evento.caminho')}>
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
              <span>{t('evento.imagemCartaz')}</span>
            </div>
          )}

          <div className="event-detail__chips">
            <Chip tone={EVENT_TYPE_TONE[event.type]}>{eventTypeLabel(event)}</Chip>
            {statusBadge ?? (
              <>
                {event.status === 'concluido' && <Chip tone="neutral">{t('estadoEvento.concluido')}</Chip>}
                {event.status === 'cancelado' && <Chip tone="warning">{t('estadoEvento.cancelado')}</Chip>}
              </>
            )}
          </div>

          <h1 className="event-detail__title">{event.title}</h1>

          <dl className="event-detail__facts">
            <div>
              <dt>{t('evento.dataHora')}</dt>
              <dd>{joinMeta(formatDate(event.date), formatTime(event.date))}</dd>
            </div>
            <div>
              <dt>{t('evento.local')}</dt>
              <dd>{locationName}</dd>
            </div>
            <div>
              <dt>{t('evento.organizador')}</dt>
              <dd>{event.organizer}</dd>
            </div>
          </dl>

          <Card as="section" aria-labelledby="evento-sobre">
            <h2 id="evento-sobre" className="event-detail__card-title">
              {t('evento.sobre')}
            </h2>
            <p className="event-detail__muted">{event.description || t('evento.descricaoBreve')}</p>
          </Card>

          <Card as="section" aria-labelledby="evento-programa">
            <h2 id="evento-programa" className="event-detail__card-title">
              {t('evento.programa')}
            </h2>
            {event.program.length === 0 ? (
              <p className="event-detail__muted">{t('evento.programaBreve')}</p>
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
              {t('evento.localizacao')}
            </h2>
            <div className="event-detail__minimap" aria-hidden="true">
              <Image size={28} strokeWidth={2} />
              <span>{t('evento.miniMapa', { name: locationName })}</span>
            </div>
            <Link to={mapHref} className="event-detail__link">
              {t('evento.verMapa')}
            </Link>
          </Card>
        </aside>
      </div>

      {children}
    </div>
  )
}

export default EventDetailView
