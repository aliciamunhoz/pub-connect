import { useParams } from 'react-router-dom'
import AdminGroupForm from '../../components/admin/AdminGroupForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import NotFoundPage from '../NotFoundPage'

/** Página de edição de um grupo pelo administrador. */
function EditGroupPage() {
  const { groupId = '' } = useParams()
  const { user } = useSession()
  const { db, error } = useDb()
  const group = db?.groups.find((item) => item.id === groupId) ?? null
  useDocumentTitle(group ? `Editar · ${group.name}` : 'Editar grupo')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>
  if (!group) return <NotFoundPage />

  return <AdminGroupForm key={group.id} db={db} admin={user} group={group} />
}

export default EditGroupPage
