import AdminEventForm from '../../components/admin/AdminEventForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

function CreateEventPage() {
  useDocumentTitle('Criar evento')
  const { user } = useSession()
  const { db, error } = useDb()

  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  return <AdminEventForm db={db} admin={user} />
}

export default CreateEventPage
