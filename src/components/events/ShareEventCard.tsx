import Card from '../ui/Card'
import Chip from '../ui/Chip'
import { useToast } from '../../context/useToast'
import { studentEventPath } from '../../routeTable'
import type { AcademicEvent } from '../../types'
import { formatDate, formatTime } from '../../utils/format'
import './EventDetailView.css'

export type ShareEventCardProps = {
  event: AcademicEvent
}

function ShareEventCard({ event }: ShareEventCardProps) {
  const toast = useToast()
  const shareUrl = `${window.location.origin}${studentEventPath(event.id)}`
  const shareText = `${event.title} · ${formatDate(event.date)} às ${formatTime(event.date)}`

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success('Link copiado')
    } catch {
      toast.info(`Copia este link: ${shareUrl}`)
    }
  }

  return (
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
  )
}

export default ShareEventCard
