import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LocationForm from '../../components/admin/LocationForm'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import SavedSummary from '../../components/ui/SavedSummary'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { resumoLocal } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { CampusLocation } from '../../types'
import '../../components/admin/UserForm.css'
import './CreateLocationPage.css'

/** Página de novo local do mapa. Depois de publicar, mostra o resumo do local criado. */
function CreateLocationPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('paginaLocal.adicionar'))
  const navigate = useNavigate()
  const { user } = useSession()
  const { db, error } = useDb()
  const [published, setPublished] = useState<CampusLocation | null>(null)
  const [formKey, setFormKey] = useState(0)

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('mapa.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  const addAnother = () => {
    setPublished(null)
    // Mudar a `key` cria um formulário novo, vazio.
    setFormKey((value) => value + 1)
    window.scrollTo({ top: 0 })
  }

  // Texto da confirmação depois de publicar.
  const description = published
    ? `${
        published.code
          ? t('paginaLocal.jaApareceCodigo', { name: published.name, code: published.code })
          : t('paginaLocal.jaAparece', { name: published.name })
      }${published.eventVenue ? t('paginaLocal.localEventos') : ''}.`
    : undefined

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/mapa">{t('mapa.titulo')}</Link>
          </li>
          <li aria-current="page">{t('paginaLocal.adicionar')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('paginaLocal.adicionar')}</h1>
        <p className="user-form__subtitle">
          {t('paginaLocal.subtituloNovo')}
        </p>
      </header>

      <LocationForm key={formKey} db={db} admin={user} onPublished={setPublished} />

      <Modal
        open={published !== null}
        onClose={addAnother}
        icon="OK"
        className="location-modal"
        title={t('paginaLocal.publicado')}
        description={description}
        actions={
          <>
            <Button variant="secondary" onClick={addAnother}>
              {t('paginaLocal.adicionarOutro')}
            </Button>
            <Button onClick={() => published && navigate(`/admin/mapa?local=${encodeURIComponent(published.id)}`)}>
              {t('paginaLocal.verNoMapa')}
            </Button>
          </>
        }
      >
        {published && <SavedSummary summary={resumoLocal(db, published)} />}
      </Modal>
    </div>
  )
}

export default CreateLocationPage
