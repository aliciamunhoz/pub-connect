import StaffProfileForm from '../../components/perfil/StaffProfileForm'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

/** Perfil do organizador. */
function ProfilePage() {
  const { t } = useLanguage()
  useDocumentTitle(t('perfilStaff.titulo'))
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('perfilEst.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  const user = db.users.find((item) => item.id === sessionUser.id)
  if (!user || user.role === 'estudante') return <p className="user-form__muted">{t('perfilStaff.naoEncontrado')}</p>

  return <StaffProfileForm key={user.id} db={db} user={user} homePath="/organizador" />
}

export default ProfilePage
