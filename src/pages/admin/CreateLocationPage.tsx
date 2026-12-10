import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LocationForm from '../../components/admin/LocationForm'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import SavedSummary from '../../components/ui/SavedSummary'
import { useSession } from '../../context/useSession'
import { resumoLocal } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { CampusLocation } from '../../types'
import '../../components/admin/UserForm.css'
import './CreateLocationPage.css'

/** Página de novo local do mapa. Depois de publicar, mostra o resumo do local criado. */
function CreateLocationPage() {
  useDocumentTitle('Adicionar local')
  const navigate = useNavigate()
  const { user } = useSession()
  const { db, error } = useDb()
  const [published, setPublished] = useState<CampusLocation | null>(null)
  const [formKey, setFormKey] = useState(0)

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar o mapa: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  const addAnother = () => {
    setPublished(null)
    // Mudar a `key` cria um formulário novo, vazio.
    setFormKey((value) => value + 1)
    window.scrollTo({ top: 0 })
  }

  // Texto da confirmação depois de publicar.
  const description = published
    ? `${published.code ? `O ${published.name} (${published.code})` : `O local “${published.name}”`} já aparece no Mapa do Campus${
        published.eventVenue ? ' e pode ser escolhido como local de eventos' : ''
      }.`
    : undefined

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/mapa">Mapa do Campus</Link>
          </li>
          <li aria-current="page">Adicionar local</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Adicionar local</h1>
        <p className="user-form__subtitle">
          Os campos com * são obrigatórios · o local fica visível no mapa para toda a comunidade
        </p>
      </header>

      <LocationForm key={formKey} db={db} admin={user} onPublished={setPublished} />

      <Modal
        open={published !== null}
        onClose={addAnother}
        icon="OK"
        className="location-modal"
        title="Local publicado!"
        description={description}
        actions={
          <>
            <Button variant="secondary" onClick={addAnother}>
              Adicionar outro local
            </Button>
            <Button onClick={() => published && navigate(`/admin/mapa?local=${encodeURIComponent(published.id)}`)}>
              Ver no mapa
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
