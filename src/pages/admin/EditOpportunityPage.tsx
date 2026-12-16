import { useParams } from 'react-router-dom'
import AdminOpportunityForm from '../../components/admin/AdminOpportunityForm'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import NotFoundPage from '../NotFoundPage'

/** Página de edição de uma oportunidade. */
function EditOpportunityPage() {
  const { opportunityId = '' } = useParams()
  const { user } = useSession()
  const { t } = useLanguage()
  const { db, error } = useDb()
  const opportunity = db?.opportunities.find((item) => item.id === opportunityId) ?? null
  useDocumentTitle(
    opportunity ? t('formOportunidade.editarDe', { title: opportunity.title }) : t('formOportunidade.tituloEditar'),
  )

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>
  if (!opportunity) return <NotFoundPage />

  return <AdminOpportunityForm key={opportunity.id} db={db} admin={user} opportunity={opportunity} />
}

export default EditOpportunityPage
