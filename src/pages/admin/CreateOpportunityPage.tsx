import AdminOpportunityForm from '../../components/admin/AdminOpportunityForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

/** Página de nova oportunidade. */
function CreateOpportunityPage() {
  useDocumentTitle('Publicar oportunidade')
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  return <AdminOpportunityForm db={db} admin={user} />
}

export default CreateOpportunityPage
