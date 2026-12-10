import { useParams } from 'react-router-dom'
import AdminOpportunityForm from '../../components/admin/AdminOpportunityForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import NotFoundPage from '../NotFoundPage'

/** Página de edição de uma oportunidade. */
function EditOpportunityPage() {
  const { opportunityId = '' } = useParams()
  const { user } = useSession()
  const { db, error } = useDb()
  const opportunity = db?.opportunities.find((item) => item.id === opportunityId) ?? null
  useDocumentTitle(opportunity ? `Editar · ${opportunity.title}` : 'Editar oportunidade')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>
  if (!opportunity) return <NotFoundPage />

  return <AdminOpportunityForm key={opportunity.id} db={db} admin={user} opportunity={opportunity} />
}

export default EditOpportunityPage
