import { useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import { Check, ImageIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import LocationPicker from '../../components/map/LocationPicker'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import Chip from '../../components/ui/Chip'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { adicionarLocal } from '../../data/admin'
import { fotoParaDataUrl } from '../../data/fotoLocal'
import { COVER_ACCEPT } from '../../data/imagemCapa'
import {
  ACESSIBILIDADE,
  CAMPOS_LOCAL,
  DIAS,
  PISOS,
  TIPOS_LOCAL,
  TIPO_CURTO,
  checklist,
  coordenadas,
  edificios,
  entradas,
  estadoDoCodigo,
  formularioLocalVazio,
  linhasDoLocal,
  nomeNoEdificio,
  paraNovoLocal,
  posicaoDentro,
  precisaDeEdificio,
  salasDoEdificio,
  validarLocal,
} from '../../data/locaisAdmin'
import type { CampoLocal, LocalForm } from '../../data/locaisAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData, CampusLocation, LocationCategory, User } from '../../types'
import '../../components/admin/UserForm.css'
import './CreateLocationPage.css'

const fieldId = (field: CampoLocal) => `local-${field}`

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

type FormProps = { db: AppData; admin: User; onPublished: (location: CampusLocation) => void }

function CreateLocationForm({ db, admin, onPublished }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState<LocalForm>(formularioLocalVazio)
  const [touched, setTouched] = useState<Partial<Record<CampoLocal, boolean>>>({})
  const [submitted, setSubmitted] = useState<'publicar' | 'rascunho' | null>(null)
  const [busy, setBusy] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const errors = validarLocal(db, form, submitted === 'rascunho')
  const shown = (field: CampoLocal) => (touched[field] || submitted ? errors[field] : undefined)
  const update = <K extends keyof LocalForm>(key: K, value: LocalForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  const blur = (field: CampoLocal) => () => setTouched((current) => ({ ...current, [field]: true }))

  const buildings = edificios(db)
  const parent = buildings.find((item) => item.id === form.parentId)
  const inBuilding = precisaDeEdificio(form)
  const code = estadoDoCodigo(db, form)
  const codeError = form.code.trim() && code.taken ? errors.code : shown('code')
  const items = checklist(db, form)
  const lines = linhasDoLocal(db, form)
  const rooms = parent ? salasDoEdificio(db, parent.id) : []
  const coords = form.x !== null && form.y !== null ? coordenadas(form.x, form.y) : null
  const pickerParent = inBuilding ? parent : undefined

  const setCategory = (category: LocationCategory) =>
    setForm((current) => ({ ...current, category }))

  const setParent = (parentId: string) => {
    const next = buildings.find((item) => item.id === parentId)
    setForm((current) => ({
      ...current,
      parentId,
      entrance: '',
      x: next ? Math.round((next.area.x + next.area.width / 2) * 10) / 10 : current.x,
      y: next ? Math.round((next.area.y + next.area.height / 2 + 2) * 10) / 10 : current.y,
    }))
  }

  const setPosition = (x: number, y: number) => {
    const point = posicaoDentro(pickerParent, x, y)
    setForm((current) => ({ ...current, x: point.x, y: point.y }))
    setTouched((current) => ({ ...current, position: true }))
  }

  const loadPhoto = async (file: File | undefined) => {
    if (!file) return
    setPhotoError(null)
    try {
      update('photo', await fotoParaDataUrl(file))
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Erro: não foi possível ler a imagem.')
    }
  }

  const save = async (rascunho: boolean) => {
    setSubmitted(rascunho ? 'rascunho' : 'publicar')
    const current = validarLocal(db, form, rascunho)
    const first = CAMPOS_LOCAL.find((field) => current[field])
    if (first) {
      const target =
        first === 'category'
          ? document.querySelector<HTMLElement>('.location-form__types button')
          : document.getElementById(fieldId(first))
      target?.focus()
      toast.info(rascunho ? 'Indica o nome e o tipo para guardar o rascunho.' : 'Corrige os campos assinalados antes de publicar.')
      return
    }
    setBusy(true)
    try {
      const location = await adicionarLocal(admin.id, paraNovoLocal(db, form, rascunho))
      if (rascunho) {
        toast.success(`Rascunho “${location.name}” guardado`)
        navigate(`/admin/mapa?local=${encodeURIComponent(location.id)}`)
        return
      }
      onPublished(location)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar o local.')
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save(false)
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragOver(false)
    loadPhoto(event.dataTransfer.files[0])
  }

  return (
    <div className="user-form__layout location-form__layout">
      <form className="user-form__main" noValidate onSubmit={submit}>
        <Card as="section" className="user-form__card" aria-labelledby="local-identificacao">
          <h2 id="local-identificacao" className="user-form__card-title">
            Identificação
          </h2>
          <Input
            id={fieldId('name')}
            label="Nome do local"
            required
            placeholder="Ex.: Laboratório de Robótica"
            value={form.name}
            error={shown('name')}
            onChange={(event) => update('name', event.target.value)}
            onBlur={blur('name')}
          />
          <fieldset className="user-form__fieldset" aria-describedby={shown('category') ? 'local-category-error' : undefined}>
            <legend className="user-form__legend">
              Tipo de local <span aria-hidden="true">*</span>
            </legend>
            <div className="user-form__chips location-form__types">
              {TIPOS_LOCAL.map((item) => (
                <Chip key={item.value} active={form.category === item.value} onClick={() => setCategory(item.value)}>
                  {item.label}
                </Chip>
              ))}
            </div>
            {shown('category') && (
              <p id="local-category-error" className="location-form__error" role="alert">
                {shown('category')}
              </p>
            )}
          </fieldset>
          {inBuilding && (
            <div className="user-form__row user-form__row--3">
              <Select
                id={fieldId('parentId')}
                label="Edifício"
                required
                placeholder="Escolhe o edifício"
                options={buildings.map((item) => ({ value: item.id, label: item.name }))}
                value={form.parentId}
                error={shown('parentId')}
                onChange={(event) => setParent(event.target.value)}
                onBlur={blur('parentId')}
              />
              <Select
                id={fieldId('floor')}
                label="Piso"
                required
                placeholder="Escolhe o piso"
                options={PISOS}
                value={form.floor}
                error={shown('floor')}
                onChange={(event) => update('floor', event.target.value)}
                onBlur={blur('floor')}
              />
              <Input
                id={fieldId('code')}
                label="Código da sala"
                required
                placeholder="Ex.: B2.08"
                value={form.code}
                error={codeError}
                hint={code.available ? 'Código disponível' : undefined}
                onChange={(event) => update('code', event.target.value.toUpperCase())}
                onBlur={blur('code')}
              />
            </div>
          )}
          <Textarea
            id="local-descricao"
            label="Descrição"
            rows={3}
            placeholder="O que existe neste local e para que é usado…"
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
          />
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="local-localizacao">
          <h2 id="local-localizacao" className="user-form__card-title">
            Localização no mapa
          </h2>
          <LocationPicker
            id={fieldId('position')}
            map={db.campusMap}
            areas={buildings}
            parentId={inBuilding ? form.parentId : ''}
            label={form.name.trim() || 'Novo local'}
            x={form.x}
            y={form.y}
            invalid={!!shown('position')}
            describedBy={shown('position') ? 'local-position-error' : undefined}
            onChange={setPosition}
          />
          {shown('position') && (
            <p id="local-position-error" className="location-form__error" role="alert">
              {shown('position')}
            </p>
          )}
          <div className="user-form__row user-form__row--3">
            <Input id="local-latitude" label="Latitude" value={coords?.latitude ?? ''} placeholder="—" readOnly />
            <Input id="local-longitude" label="Longitude" value={coords?.longitude ?? ''} placeholder="—" readOnly />
            <Select
              id="local-entrada"
              label="Entrada mais próxima"
              options={[{ value: '', label: 'Sem indicação' }, ...entradas(parent)]}
              value={form.entrance}
              onChange={(event) => update('entrance', event.target.value)}
            />
          </div>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="local-informacoes">
          <h2 id="local-informacoes" className="user-form__card-title">
            Informações para a comunidade
          </h2>
          <div className="user-form__row user-form__row--3">
            <Input
              id={fieldId('capacity')}
              label="Capacidade (pessoas)"
              inputMode="numeric"
              placeholder="Ex.: 30"
              value={form.capacity}
              error={shown('capacity')}
              onChange={(event) => update('capacity', event.target.value)}
              onBlur={blur('capacity')}
            />
            <Input
              id="local-abre"
              type="time"
              label="Abre às"
              value={form.opens}
              onChange={(event) => update('opens', event.target.value)}
            />
            <Input
              id={fieldId('closes')}
              type="time"
              label="Fecha às"
              value={form.closes}
              error={shown('closes')}
              onChange={(event) => update('closes', event.target.value)}
              onBlur={blur('closes')}
            />
          </div>
          <fieldset className="user-form__fieldset">
            <legend className="user-form__legend">Dias de funcionamento</legend>
            <div className="user-form__chips">
              {DIAS.map((day) => (
                <Chip key={day} active={form.days.includes(day)} onClick={() => update('days', toggle(form.days, day))}>
                  {day}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset className="user-form__fieldset">
            <legend className="user-form__legend">Acessibilidade e serviços</legend>
            <div className="location-form__checks">
              {ACESSIBILIDADE.map((item) => (
                <Checkbox
                  key={item}
                  label={item}
                  checked={form.amenities.includes(item)}
                  onChange={() => update('amenities', toggle(form.amenities, item))}
                />
              ))}
            </div>
          </fieldset>
          <Input
            id={fieldId('contact')}
            type="email"
            label="Contacto do responsável"
            placeholder="Ex.: robotica@upb.pt"
            value={form.contact}
            error={shown('contact')}
            onChange={(event) => update('contact', event.target.value)}
            onBlur={blur('contact')}
          />
          <div className="user-form__fieldset">
            <p className="user-form__legend" id="local-foto-label">
              Fotografia do local
            </p>
            {form.photo ? (
              <div className="location-form__photo">
                <img src={form.photo} alt="Fotografia escolhida para o local" />
                <Button variant="secondary" size="sm" onClick={() => update('photo', '')}>
                  Remover fotografia
                </Button>
              </div>
            ) : (
              <label
                className={`location-form__drop${dragOver ? ' location-form__drop--over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
              >
                <input
                  type="file"
                  className="sr-only"
                  accept={COVER_ACCEPT}
                  aria-labelledby="local-foto-label"
                  aria-describedby={photoError ? 'local-foto-erro' : undefined}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => {
                    loadPhoto(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
                Arrasta uma fotografia (JPG/PNG, até 5 MB) ou clica para escolher
              </label>
            )}
            {photoError && (
              <p id="local-foto-erro" className="location-form__error" role="alert">
                {photoError}
              </p>
            )}
          </div>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="local-visibilidade">
          <h2 id="local-visibilidade" className="user-form__card-title">
            Visibilidade e utilização
          </h2>
          <Toggle
            label="Visível no mapa para estudantes e organizadores"
            checked={form.visible}
            onChange={(event) => update('visible', event.target.checked)}
          />
          <Toggle
            label="Pode ser escolhido como local de eventos"
            checked={form.eventVenue}
            onChange={(event) => update('eventVenue', event.target.checked)}
          />
          <Toggle
            label="Aparece nas sugestões de espaços de estudo"
            checked={form.studySuggestion}
            onChange={(event) => update('studySuggestion', event.target.checked)}
          />
        </Card>

        <div className="user-form__actions location-form__actions">
          <Link to="/admin/mapa" className="location-form__cancel">
            Cancelar
          </Link>
          <Button variant="secondary" disabled={busy} onClick={() => save(true)}>
            Guardar rascunho
          </Button>
          <Button type="submit" disabled={busy}>
            Publicar local
          </Button>
        </div>
      </form>

      <div className="user-form__aside location-form__aside">
        <Card as="section" className="user-form__card" aria-labelledby="local-previsualizacao">
          <div className="location-form__aside-head">
            <h2 id="local-previsualizacao" className="user-form__card-title">
              Pré-visualização
            </h2>
            <span className="user-form__muted">Como a comunidade vê</span>
          </div>
          <div className="location-preview">
            {form.photo ? (
              <img className="location-preview__photo" src={form.photo} alt="" />
            ) : (
              <div className="location-preview__photo location-preview__photo--empty">
                <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
                <span>Fotografia do local</span>
              </div>
            )}
            {form.category && (
              <Chip tone="accent" className="location-preview__type">
                {TIPO_CURTO[form.category]}
              </Chip>
            )}
            <p className="location-preview__name">{form.name.trim() || 'Nome do local'}</p>
            <ul className="location-preview__lines">
              {lines.building && <li>{lines.building}</li>}
              {lines.hours && <li>{lines.hours}</li>}
              {lines.capacity && <li>{lines.capacity}</li>}
            </ul>
            <span className="btn btn--secondary btn--sm location-preview__cta" aria-hidden="true">
              Como chegar
            </span>
          </div>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="local-checklist">
          <h2 id="local-checklist" className="user-form__card-title">
            Checklist
          </h2>
          <ul className="location-checklist">
            {items.map((item) => (
              <li key={item.label} className={item.done ? 'location-checklist__item--done' : undefined}>
                <span className="location-checklist__box" aria-hidden="true">
                  {item.done && <Check size={12} strokeWidth={3} />}
                </span>
                {item.label}
                <span className="sr-only">{item.done ? ' · concluído' : ' · em falta'}</span>
              </li>
            ))}
          </ul>
        </Card>

        {parent && inBuilding && (
          <Card as="section" className="user-form__card" aria-labelledby="local-no-edificio">
            <h2 id="local-no-edificio" className="user-form__card-title">
              Locais neste edifício ({rooms.length})
            </h2>
            {rooms.length === 0 ? (
              <p className="user-form__muted">Ainda não há salas registadas neste edifício.</p>
            ) : (
              <ul className="location-rooms">
                {rooms.map((room) => (
                  <li key={room.id}>{nomeNoEdificio(room)}</li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}

function CreateLocationPage() {
  useDocumentTitle('Adicionar local')
  const navigate = useNavigate()
  const { user } = useSession()
  const { db, error } = useDb()
  const [published, setPublished] = useState<CampusLocation | null>(null)
  const [formKey, setFormKey] = useState(0)

  if (error) return <p className="user-form__muted">Não foi possível carregar o mapa: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  const addAnother = () => {
    setPublished(null)
    setFormKey((value) => value + 1)
    window.scrollTo({ top: 0 })
  }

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

      <CreateLocationForm key={formKey} db={db} admin={user} onPublished={setPublished} />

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
      />
    </div>
  )
}

export default CreateLocationPage
