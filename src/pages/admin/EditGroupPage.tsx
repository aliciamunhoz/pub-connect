import { useParams } from 'react-router-dom'
import AdminGroupForm from '../../components/admin/AdminGroupForm'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useLanguage } from '../../context/useLanguage'
import NotFoundPage from '../NotFoundPage'

/** Página de edição de um grupo pelo administrador. */
function EditGroupPage() {
  const { groupId = '' } = useParams()
  const { user } = useSession()
  const { t } = useLanguage()
  const { db, error } = useDb()
  const group = db?.groups.find((item) => item.id === groupId) ?? null
  useDocumentTitle(group ? t('adminGrupos.editarTitulo', { name: group.name }) : t('adminGrupos.editarGrupo'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>
  if (!group) return <NotFoundPage />

  return <AdminGroupForm key={group.id} db={db} admin={user} group={group} />
}

export default EditGroupPage
