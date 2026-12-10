import { Calendar } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './EventRow.css'

/** `children` são as ações à direita da linha. */
export type EventRowProps = {
  title: string
  href: string
  meta: string
  children?: ReactNode
}

/** Linha compacta de evento, usada nos painéis. */
function EventRow({ title, href, meta, children }: EventRowProps) {
  return (
    <li className="event-row">
      <span className="event-row__icon" aria-hidden="true">
        <Calendar size={22} strokeWidth={1.75} />
      </span>
      <div className="event-row__text">
        <Link to={href} className="event-row__title">
          {title}
        </Link>
        <span className="event-row__meta">{meta}</span>
      </div>
      {/* As ações (botões) são opcionais. */}
      {children && <div className="event-row__actions">{children}</div>}
    </li>
  )
}

export default EventRow
