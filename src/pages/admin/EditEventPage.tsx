import { Link, useParams } from 'react-router-dom'
import AdminEventForm from '../../components/admin/AdminEventForm'
import Card from '../../components/ui/Card'
import { useSession } from '../../context/useSession'
import { adminEventPath } from '../../data/eventosAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import NotFoundPage from '../NotFoundPage'

/** Página de edição de um evento pelo administrador. */
function EditEventPage() {
  const { eventId = '' } = useParams()
  const { user } = useSession()
  const { db, error } = useDb()
  const event = db?.events.find((item) => item.id === eventId) ?? null
  useDocumentTitle(event ? `Editar · ${event.title}` : 'Editar evento')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>
  if (!event) return <NotFoundPage />
  // Eventos cancelados ou concluídos já não se editam.
  if (['cancelado', 'concluido'].includes(event.status)) {
    return (
      <Card as="section" className="user-form__card">
        <h1 className="user-form__card-title">Este evento já não pode ser editado</h1>
        <p className="user-form__muted">
          “{event.title}” está {event.status === 'cancelado' ? 'cancelado' : 'concluído'}.
        </p>
        <Link to={adminEventPath(event.id)} className="btn btn--secondary btn--md">
          Voltar ao evento
        </Link>
      </Card>
    )
  }

  return <AdminEventForm key={event.id} db={db} admin={user} event={event} />
}

export default EditEventPage
