import AdminGroupForm from '../../components/admin/AdminGroupForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

/** Página de novo grupo do administrador. */
function CreateGroupPage() {
  useDocumentTitle('Novo grupo')
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  return <AdminGroupForm db={db} admin={user} />
}

export default CreateGroupPage
