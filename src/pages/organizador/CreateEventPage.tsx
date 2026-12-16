import { useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import { Image } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import CoverUploadDialog from '../../components/events/CoverUploadDialog'
import type { CoverSource } from '../../components/events/CoverUploadDialog'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { EVENT_TYPE_TONE } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import {
  CAMPOS_EVENTO,
  CAMPOS_RASCUNHO,
  EVENT_TYPE_OPTIONS,
  checklistEvento,
  formularioDoEvento,
  formularioVazio,
  hojeLocal,
  validarEvento,
} from '../../data/formularioEvento'
import type { CampoEvento, ErrosEvento, EventoForm } from '../../data/formularioEvento'
import { atualizarRascunho, criarEvento, rascunhoDe } from '../../data/organizador'
import { resumoEvento } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AcademicEvent, AppData, EventCover, User } from '../../types'
import { formatBytes, formatDate, joinMeta } from '../../utils/format'
import { t } from '../../i18n/translate'
import '../../components/events/EventCard.css'
import NotFoundPage from '../NotFoundPage'
import './CreateEventPage.css'

/** Campos que já perderam o foco (para mostrar os erros). */
type Touched = Partial<Record<CampoEvento, boolean>>

/** Capa escolhida e a imagem original, para voltar a recortar. */
type CoverState = { value: EventCover; source: CoverSource | null }

/** Com `draft` continua um rascunho; `initialLocation` vem do mapa. */
type EventFormProps = {
  db: AppData
  user: User
  draft: AcademicEvent | null
  initialLocation: string
}

/** Diálogo de capa: novo upload, edição do recorte ou fechado. */
type DialogState = { mode: 'novo'; files?: File[] } | { mode: 'editar' } | null

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoEvento) => `evento-${field}`

/** Foca o primeiro campo da lista que tenha erro. */
function focusFirst(errors: ErrosEvento, fields: CampoEvento[]) {
  const first = fields.find((field) => errors[field])
  // Leva o foco ao primeiro campo com erro, pela ordem do formulário.
  if (first) document.getElementById(fieldId(first))?.focus()
}

/** Pré-visualização do cartão do evento. */
function EventPreview({ db, form, cover }: { db: AppData; form: EventoForm; cover: EventCover | null }) {
  const location = db.locations.find((item) => item.id === form.locationId)
  // Texto de exemplo enquanto a data não está escolhida.
  const when = form.date ? joinMeta(formatDate(`${form.date}T00:00`), form.start || null) : t('criarEvento.dataHora')

  return (
    <div className="create-event__preview card">
      {cover ? (
        <img className="event-card__image event-card__image--cover" src={cover.src} alt={cover.alt} />
      ) : (
        <div className="event-card__image" aria-hidden="true">
          <Image size={28} strokeWidth={2} />
          <span>{t('criarEvento.imagem')}</span>
        </div>
      )}
      <Chip tone={form.type ? EVENT_TYPE_TONE[form.type] : 'neutral'} className="event-card__type">
        {form.type ? t(`tipoEvento.${form.type}`) : t('formEventoAdmin.tipoPreview')}
      </Chip>
      <p className="event-card__title">{form.title.trim() || t('formEventoAdmin.tituloPreview')}</p>
      <p className="event-card__meta">{when}</p>
      <p className="event-card__meta">{location?.name ?? t('campo.local')}</p>
      <p className="event-card__capacity">{t('criarEvento.vagas', { value: form.capacity.trim() ? `0/${form.capacity.trim()}` : '—' })}</p>
    </div>
  )
}

/** Formulário de evento do organizador: guarda rascunho ou submete à aprovação. */
function EventForm({ db, user, draft, initialLocation }: EventFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirmation = useSavedSummary()
  // Volta a desenhar o formulário quando o idioma muda.
  const { t } = useLanguage()
  const [form, setForm] = useState<EventoForm>(() => (draft ? formularioDoEvento(draft) : formularioVazio(initialLocation)))
  const [touched, setTouched] = useState<Touched>({})
  const [submitted, setSubmitted] = useState<'rascunho' | 'submeter' | null>(null)
  const [busy, setBusy] = useState(false)
  const [cover, setCover] = useState<CoverState | null>(() => (draft?.cover ? { value: draft.cover, source: null } : null))
  const [dialog, setDialog] = useState<DialogState>(null)
  const [dropping, setDropping] = useState(false)

  const errors = validarEvento(db, form)
  // Campos cujos erros aparecem depois de tentar gravar: todos ao submeter, só os mínimos num rascunho.
  const visibleFields = submitted === 'submeter' ? CAMPOS_EVENTO : submitted === 'rascunho' ? CAMPOS_RASCUNHO : []
  const shown = (field: CampoEvento) =>
    touched[field] || visibleFields.includes(field) ? errors[field] : undefined
  const checklist = checklistEvento(errors, !!cover)
  // Só edifícios e salas podem receber eventos.
  const locationOptions = db.locations
    .filter((location) => ['edificios', 'salas'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
  // Com local e data válidos, a dica do campo confirma que o local está disponível.
  const locationReady = form.locationId && form.date && !errors.locationId

  const update = <K extends keyof EventoForm>(key: K, value: EventoForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    // Escolhas em listas e datas contam logo como tocadas.
    if (key === 'date' || key === 'type' || key === 'locationId') setTouched((current) => ({ ...current, [key]: true }))
  }

  const applyCover = (value: EventCover, source: CoverSource) => {
    // Guarda a capa anterior para o "Desfazer" do toast.
    const previous = cover
    setCover({ value, source })
    setDialog(null)
    toast.show(t('criarEvento.capaCarregada'), {
      tone: 'success',
      duration: 6000,
      action: { label: t('formEventoAdmin.anular'), onClick: () => setCover(previous) },
    })
  }

  const removeCover = () => {
    const previous = cover
    setCover(null)
    toast.show(t('criarEvento.capaRemovida'), {
      tone: 'info',
      duration: 6000,
      action: { label: t('formEventoAdmin.anular'), onClick: () => setCover(previous) },
    })
  }

  const dropCover = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setDropping(false)
    // Largar ficheiros na área da capa abre o diálogo já com eles.
    const files = Array.from(event.dataTransfer.files)
    if (files.length > 0) setDialog({ mode: 'novo', files })
  }

  const blur = (field: CampoEvento) => () => setTouched((current) => ({ ...current, [field]: true }))

  const save = async (mode: 'rascunho' | 'submeter') => {
    setSubmitted(mode)
    const required = mode === 'submeter' ? CAMPOS_EVENTO : CAMPOS_RASCUNHO
    // Rascunho exige só os campos mínimos; submeter exige todos.
    if (required.some((field) => errors[field])) {
      focusFirst(errors, required)
      toast.info(mode === 'submeter' ? t('criarEvento.corrigeSubmeter') : t('criarEvento.rascunhoIncompleto'))
      return
    }
    if (!form.type) return
    const location = db.locations.find((item) => item.id === form.locationId)
    // Capacidade vazia = entrada livre.
    const capacity = form.capacity.trim() ? Number(form.capacity) : null
    setBusy(true)
    try {
      const input = {
        title: form.title,
        type: form.type,
        date: `${form.date}T${form.start || '09:00'}`,
        endTime: form.end || undefined,
        location: location?.name,
        locationId: location?.id ?? null,
        capacity: capacity !== null && Number.isInteger(capacity) && capacity > 0 ? capacity : null,
        description: form.description,
        certificate: form.certificate,
        requiresValidation: form.requiresValidation,
        reminder24h: form.reminder24h,
        cover: cover?.value ?? null,
        rascunho: mode === 'rascunho',
      }
      // Continua o rascunho aberto ou cria um evento novo.
      const saved = draft ? await atualizarRascunho(user.id, draft.id, input) : await criarEvento(user.id, input)
      // Ao submeter, a lista de eventos mostra a confirmação (id no estado da navegação).
      if (mode === 'submeter') {
        navigate('/organizador/eventos', { state: { submetido: saved.id } })
      } else {
        navigate('/organizador/eventos?separador=rascunhos')
        confirmation.show({
          title: t('formEventoAdmin.rascunhoGuardado'),
          description: t('criarEvento.ficaRascunhos'),
          before: draft ? resumoEvento(draft) : undefined,
          summary: resumoEvento(saved),
        })
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formEventoAdmin.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save('submeter')
  }

  return (
    <div className="create-event">
      <nav className="create-event__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/organizador/eventos">{t('meusEventos.titulo')}</Link>
          </li>
          <li aria-current="page">{draft ? t('criarEvento.continuarRascunho') : t('criarEvento.titulo')}</li>
        </ol>
      </nav>

      <header className="create-event__header">
        <h1 className="create-event__title">{draft ? t('criarEvento.continuarRascunho') : t('criarEvento.titulo')}</h1>
        <p className="create-event__muted">
          {draft ? t('criarEvento.obrigatoriosDe', { title: draft.title }) : t('criarEvento.obrigatorios')}
        </p>
      </header>

      <div className="create-event__layout">
        <Card as="section" aria-labelledby="criar-evento-info">
          <form className="create-event__form" noValidate onSubmit={submit}>
            <h2 id="criar-evento-info" className="create-event__card-title">
              {t('criarEvento.informacao')}
            </h2>

            <Input
              id={fieldId('title')}
              label={t('campo.titulo')}
              required
              placeholder={t('criarEvento.tituloPlaceholder')}
              value={form.title}
              error={shown('title')}
              onChange={(event) => update('title', event.target.value)}
              onBlur={blur('title')}
            />

            <div className="create-event__row create-event__row--2">
              <Select
                id={fieldId('type')}
                label={t('criarGrupo.tipo')}
                required
                placeholder={t('criarEvento.selecionarTipo')}
                options={EVENT_TYPE_OPTIONS}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as EventoForm['type'])}
                onBlur={blur('type')}
              />
              <Input
                id={fieldId('capacity')}
                label={t('criarEvento.capacidade')}
                required
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder={t('criarEvento.capacidadePlaceholder')}
                value={form.capacity}
                error={shown('capacity')}
                onChange={(event) => update('capacity', event.target.value)}
                onBlur={blur('capacity')}
              />
            </div>

            <div className="create-event__row create-event__row--3">
              <Input
                id={fieldId('date')}
                label={t('eventoGrupo.data')}
                required
                type="date"
                min={hojeLocal().date}
                value={form.date}
                error={shown('date')}
                onChange={(event) => update('date', event.target.value)}
                onBlur={blur('date')}
              />
              <Input
                id={fieldId('start')}
                label={t('criarEvento.inicio')}
                required
                type="time"
                value={form.start}
                error={shown('start')}
                onChange={(event) => update('start', event.target.value)}
                onBlur={blur('start')}
              />
              <Input
                id={fieldId('end')}
                label={t('criarEvento.fim')}
                required
                type="time"
                value={form.end}
                error={shown('end')}
                onChange={(event) => update('end', event.target.value)}
                onBlur={blur('end')}
              />
            </div>

            <Select
              id={fieldId('locationId')}
              label={t('campo.local')}
              required
              placeholder={t('criarEvento.selecionarLocal')}
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              hint={locationReady ? t('criarEvento.disponivel') : t('criarGrupo.locaisMapa')}
              onChange={(event) => update('locationId', event.target.value)}
              onBlur={blur('locationId')}
            />

            <Textarea
              id={fieldId('description')}
              label={t('formEventoAdmin.descricao')}
              required
              rows={3}
              placeholder={t('criarEvento.descricaoPlaceholder')}
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />

            {cover ? (
              <div className="create-event__cover">
                <img src={cover.value.src} alt={cover.value.alt} className="create-event__cover-image" />
                <div className="create-event__cover-bar">
                  <span className="create-event__cover-meta">
                    {joinMeta(
                      cover.value.fileName,
                      formatBytes(cover.value.sizeBytes),
                      `${cover.value.width} × ${cover.value.height} px`,
                      t('criarEvento.capaCarregadaMeta'),
                    )}
                  </span>
                  <div className="create-event__cover-actions">
                    {cover.source && (
                      <button type="button" className="create-event__link" onClick={() => setDialog({ mode: 'editar' })}>
                        {t('criarEvento.editarRecorte')}
                      </button>
                    )}
                    <button type="button" className="create-event__link" onClick={() => setDialog({ mode: 'novo' })}>
                      {t('formEventoAdmin.substituir')}
                    </button>
                    <button type="button" className="create-event__link" onClick={removeCover}>
                      {t('formEventoAdmin.remover')}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className={['create-event__dropzone', dropping ? 'is-dragging' : null].filter(Boolean).join(' ')}
                onClick={() => setDialog({ mode: 'novo' })}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDropping(true)
                }}
                onDragLeave={() => setDropping(false)}
                onDrop={dropCover}
              >
                {t('criarEvento.arrastaCapa')}
              </button>
            )}

            <fieldset className="create-event__options">
              <legend className="create-event__legend">{t('criarEvento.opcoes')}</legend>
              <Toggle
                label={t('criarEvento.validacao')}
                checked={form.requiresValidation}
                onChange={(event) => update('requiresValidation', event.target.checked)}
              />
              <Toggle
                label={t('criarEvento.certificado')}
                checked={form.certificate}
                onChange={(event) => update('certificate', event.target.checked)}
              />
              <Toggle
                label={t('criarEvento.lembrete')}
                checked={form.reminder24h}
                onChange={(event) => update('reminder24h', event.target.checked)}
              />
            </fieldset>

            <div className="create-event__actions">
              <Link to="/organizador/eventos" className="btn btn--link btn--md">
                {t('envio.cancelar')}
              </Link>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => save('rascunho')}>
                {t('formEventoAdmin.guardarRascunho')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t('criarEvento.submeter')}
              </Button>
            </div>
          </form>
        </Card>

        <div className="create-event__aside">
          <Card as="section" aria-labelledby="criar-evento-preview">
            <h2 id="criar-evento-preview" className="create-event__card-title">
              {t('criarEvento.preVisualizacao')}
            </h2>
            <EventPreview db={db} form={form} cover={cover?.value ?? null} />
          </Card>

          <Card as="section" aria-labelledby="criar-evento-checklist">
            <h2 id="criar-evento-checklist" className="create-event__card-title">
              {t('criarEvento.checklist')}
            </h2>
            <ul className="create-event__checklist">
              {checklist.map((item) => (
                <li key={item.id} className={item.done ? 'is-done' : undefined}>
                  <span className="create-event__check" aria-hidden="true" />
                  {item.label}
                  <span className="sr-only">{item.done ? t('criarGrupo.concluido') : t('criarGrupo.porCompletar')}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {dialog && (
        <CoverUploadDialog
          initial={dialog.mode === 'editar' ? (cover?.source ?? null) : null}
          initialFiles={dialog.mode === 'novo' ? dialog.files : undefined}
          onClose={() => setDialog(null)}
          onConfirm={applyCover}
        />
      )}
    </div>
  )
}

/** Página de novo evento ou de continuação de um rascunho (`?rascunho=id`). */
function CreateEventPage() {
  const [params] = useSearchParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  // `?rascunho=id` abre um rascunho do próprio organizador para continuar.
  const draftId = params.get('rascunho')
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const draft = db && user && draftId ? rascunhoDe(db, user, draftId) : null
  const { t } = useLanguage()
  useDocumentTitle(draft ? t('criarEvento.continuarRascunho') : t('criarEvento.titulo'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="create-event__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="create-event__muted">{t('comum.aCarregar')}</p>
  if (draftId && !draft) return <NotFoundPage />

  return (
    <EventForm
      key={draft?.id ?? 'novo'}
      db={db}
      user={user}
      draft={draft}
      initialLocation={params.get('local') ?? ''}
    />
  )
}

export default CreateEventPage
