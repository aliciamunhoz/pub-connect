import AdminOpportunityForm from '../../components/admin/AdminOpportunityForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

function CreateOpportunityPage() {
  useDocumentTitle('Publicar oportunidade')
  const { user } = useSession()
  const { db, error } = useDb()

  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  return <AdminOpportunityForm db={db} admin={user} />
}

export default CreateOpportunityPage
