import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import LocationForm from '../../components/admin/LocationForm'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import SavedSummary from '../../components/ui/SavedSummary'
import { useSession } from '../../context/useSession'
import { resumoLocal } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { CampusLocation } from '../../types'
import NotFoundPage from '../NotFoundPage'
import '../../components/admin/UserForm.css'
import './CreateLocationPage.css'

/** Página de edição de um local do mapa. */
function EditLocationPage() {
  const { locationId = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useSession()
  const { db, error } = useDb()
  const [published, setPublished] = useState<CampusLocation | null>(null)
  const location = db?.locations.find((item) => item.id === locationId) ?? null
  useDocumentTitle(location ? `Editar · ${location.name}` : 'Editar local')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar o mapa: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>
  // Só dá 404 se o local não existir e não tiver acabado de ser publicado aqui.
  if (!location && !published) return <NotFoundPage />

  const target = published ?? location
  const openOnMap = () => target && navigate(`/admin/mapa?local=${encodeURIComponent(target.id)}`)

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/mapa">Mapa do Campus</Link>
          </li>
          {target && <li>{target.name}</li>}
          <li aria-current="page">Editar</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Editar local</h1>
        <p className="user-form__subtitle">
          Os campos com * são obrigatórios · as alterações ficam visíveis no mapa para toda a comunidade
        </p>
      </header>

      {location && <LocationForm key={location.id} db={db} admin={user} location={location} onPublished={setPublished} />}

      <Modal
        open={published !== null}
        onClose={openOnMap}
        icon="OK"
        className="location-modal"
        title="Local publicado!"
        description={published ? `O local “${published.name}” já aparece no Mapa do Campus.` : undefined}
        actions={<Button onClick={openOnMap}>Ver no mapa</Button>}
      >
        {published && <SavedSummary summary={resumoLocal(db, published)} />}
      </Modal>
    </div>
  )
}

export default EditLocationPage
