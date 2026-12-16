import AdminGroupForm from '../../components/admin/AdminGroupForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useLanguage } from '../../context/useLanguage'

/** Página de novo grupo do administrador. */
function CreateGroupPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('adminGrupos.novoTitulo'))
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  return <AdminGroupForm db={db} admin={user} />
}

export default CreateGroupPage
