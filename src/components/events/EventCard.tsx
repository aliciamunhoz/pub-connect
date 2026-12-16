import { Image } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import { EVENT_TYPE_TONE } from '../ui/status'
import { capacityLabel } from '../../data/agenda'
import { useLanguage } from '../../context/useLanguage'
import { eventTypeLabel } from '../../i18n/labels'
import type { AcademicEvent } from '../../types'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './EventCard.css'

/** `action` é um botão opcional (ex.: Inscrever). */
export type EventCardProps = {
  event: AcademicEvent
  href: string
  action?: ReactNode
}

/** Cartão de evento da agenda: data, título, local, vagas e ação. */
function EventCard({ event, href, action }: EventCardProps) {
  const { t } = useLanguage()
  return (
    <Card as="article" className="event-card">
      {/* Sem capa, mostra um espaço reservado decorativo. */}
      {event.cover ? (
        <img className="event-card__image event-card__image--cover" src={event.cover.src} alt={event.cover.alt} />
      ) : (
        <div className="event-card__image" aria-hidden="true">
          <Image size={28} strokeWidth={2} />
          <span>{t('evento.imagem')}</span>
        </div>
      )}
      <Chip tone={EVENT_TYPE_TONE[event.type]} className="event-card__type">
        {eventTypeLabel(event)}
      </Chip>
      <h2 className="event-card__title">
        <Link to={href}>{event.title}</Link>
      </h2>
      <p className="event-card__meta">{joinMeta(formatDate(event.date), formatTime(event.date))}</p>
      <p className="event-card__meta">{event.location ?? t('comum.localADefinir')}</p>
      <div className="event-card__footer">
        <span className="event-card__capacity">{capacityLabel(event)}</span>
        {action}
      </div>
    </Card>
  )
}

export default EventCard
