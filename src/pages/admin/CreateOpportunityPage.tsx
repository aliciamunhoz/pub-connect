import AdminOpportunityForm from '../../components/admin/AdminOpportunityForm'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

/** Página de nova oportunidade. */
function CreateOpportunityPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('formOportunidade.tituloPublicar'))
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  return <AdminOpportunityForm db={db} admin={user} />
}

export default CreateOpportunityPage
