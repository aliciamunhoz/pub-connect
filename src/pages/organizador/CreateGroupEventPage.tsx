import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DateBlock from '../../components/events/DateBlock'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Radio from '../../components/ui/Radio'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoEvento } from '../../data/resumos'
import {
  CAMPOS_NUCLEO,
  CAMPOS_RASCUNHO_NUCLEO,
  criarEventoDoNucleo,
  formularioNucleoVazio,
  localDoEvento,
  validarEventoNucleo,
} from '../../data/eventosNucleo'
import type { CampoNucleo, ErrosNucleo, EventoNucleoForm } from '../../data/eventosNucleo'
import { EVENT_TYPE_OPTIONS, hojeLocal } from '../../data/formularioEvento'
import { grupoGerido } from '../../data/nucleo'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { MessageKey } from '../../i18n/translate'
import { organizerEventPath, organizerGroupPath } from '../../routeTable'
import type { AppData, Group, User } from '../../types'
import { formatDate, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './CreateEventPage.css'
import './EditGroupPage.css'
import './CreateGroupEventPage.css'

/** Campos que já perderam o foco (para mostrar os erros). */
type Touched = Partial<Record<CampoNucleo, boolean>>

/** Props do formulário. */
type FormProps = {
  db: AppData
  user: User
  group: Group
}

/** Opções de publicar já ou guardar como rascunho. */
const PUBLISH_OPTIONS: { value: boolean; title: MessageKey; description: MessageKey }[] = [
  // Os textos são chaves de tradução, lidas no componente.
  { value: false, title: 'eventoGrupo.rascunhoTitulo', description: 'eventoGrupo.rascunhoTexto' },
  { value: true, title: 'eventoGrupo.publicarTitulo', description: 'eventoGrupo.publicarTexto' },
]

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoNucleo) => `evento-nucleo-${field}`

/** Foca o primeiro campo da lista que tenha erro. */
function focusFirst(errors: ErrosNucleo, fields: CampoNucleo[]) {
  const first = fields.find((field) => errors[field])
  // Leva o foco ao primeiro campo com erro, pela ordem do formulário.
  if (first) document.getElementById(fieldId(first))?.focus()
}

/** Formulário de evento dentro de um grupo gerido pelo organizador. */
function GroupEventForm({ db, user, group }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const saved = useSavedSummary()
  const { t } = useLanguage()
  // Tipos de evento no idioma atual (o valor guardado continua a ser o código do tipo).
  const typeOptions = EVENT_TYPE_OPTIONS.map((item) => ({ value: item.value, label: t(`tipoEvento.${item.value}`) }))
  const [form, setForm] = useState<EventoNucleoForm>(formularioNucleoVazio)
  const [touched, setTouched] = useState<Touched>({})
  const [submitted, setSubmitted] = useState<'rascunho' | 'publicar' | null>(null)
  const [busy, setBusy] = useState(false)

  const back = organizerGroupPath(group.id, 'gerir')
  const errors = validarEventoNucleo(db, form)
  // Erros visíveis depois de tentar gravar: todos ao publicar, só os mínimos num rascunho.
  const visible = submitted === 'publicar' ? CAMPOS_NUCLEO : submitted === 'rascunho' ? CAMPOS_RASCUNHO_NUCLEO : []
  const shown = (field: CampoNucleo) => (touched[field] || visible.includes(field) ? errors[field] : undefined)
  const locationOptions = db.locations
    .filter((location) => ['edificios', 'salas', 'bibliotecas', 'estudo'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
  // Com local e data válidos, a dica do campo confirma que o local está disponível.
  const locationReady = form.locationId && form.date && !errors.locationId
  const location = localDoEvento(db, form.locationId)
  const capacity = form.capacity.trim()

  const update = <K extends keyof EventoNucleoForm>(key: K, value: EventoNucleoForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (key === 'date' || key === 'locationId') setTouched((current) => ({ ...current, [key]: true }))
  }

  const blur = (field: CampoNucleo) => () => setTouched((current) => ({ ...current, [field]: true }))

  const save = async (publicar: boolean) => {
    const mode = publicar ? 'publicar' : 'rascunho'
    setSubmitted(mode)
    // Valida com a opção escolhida no botão, que pode ser diferente da do formulário.
    const next = { ...form, publicar }
    const currentErrors = validarEventoNucleo(db, next)
    const required = publicar ? CAMPOS_NUCLEO : CAMPOS_RASCUNHO_NUCLEO
    if (required.some((field) => currentErrors[field])) {
      setForm(next)
      focusFirst(currentErrors, required)
      toast.info(publicar ? t('formEventoAdmin.corrigePublicar') : t('eventoGrupo.rascunhoIncompleto'))
      return
    }
    setBusy(true)
    try {
      const event = await criarEventoDoNucleo(user.id, group.id, next)
      navigate(`${back}?separador=eventos`)
      saved.show({
        title: event.status === 'publicado' ? t('formEventoAdmin.publicado') : t('formEventoAdmin.rascunhoGuardado'),
        description:
          event.status === 'publicado'
            ? t('eventoGrupo.naAgenda', { name: group.name })
            : t('eventoGrupo.ficaRascunhos'),
        summary: resumoEvento(event),
        links: event.status === 'publicado' ? [{ label: t('eventoGrupo.verEvento'), to: organizerEventPath(event.id) }] : undefined,
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formEventoAdmin.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Enter segue a opção de publicação escolhida no formulário.
    save(form.publicar)
  }

  return (
    <div className="create-event">
      <Link to={back} className="group-settings__back">
        {t('definicoes.voltar', { name: group.name })}
      </Link>

      <header className="create-event__header">
        <h1 className="create-event__title">{t('eventoGrupo.titulo')}</h1>
        <p className="create-event__muted">
          {t('eventoGrupo.subtitulo', { name: group.name })}
        </p>
      </header>

      <div className="create-event__layout">
        <form className="group-event__form" noValidate onSubmit={submit}>
          <Card as="section" aria-labelledby="evento-nucleo-info" className="create-event__form">
            <h2 id="evento-nucleo-info" className="create-event__card-title">
              {t('eventoGrupo.informacao')}
            </h2>

            <div className="create-event__row group-event__row--title">
              <Input
                id={fieldId('title')}
                label={t('formEventoAdmin.titulo')}
                required
                placeholder={t('eventoGrupo.tituloPlaceholder')}
                value={form.title}
                error={shown('title')}
                onChange={(event) => update('title', event.target.value)}
                onBlur={blur('title')}
              />
              <Select
                label={t('criarGrupo.tipo')}
                options={typeOptions}
                value={form.type}
                onChange={(event) => update('type', event.target.value as EventoNucleoForm['type'])}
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
                label={t('formEventoAdmin.horaInicio')}
                required
                type="time"
                value={form.start}
                error={shown('start')}
                onChange={(event) => update('start', event.target.value)}
                onBlur={blur('start')}
              />
              <Input
                id={fieldId('capacity')}
                label={t('eventoGrupo.lotacao')}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder={t('eventoGrupo.lotacaoPlaceholder')}
                hint={t('eventoGrupo.lugares')}
                value={form.capacity}
                error={shown('capacity')}
                onChange={(event) => update('capacity', event.target.value)}
                onBlur={blur('capacity')}
              />
            </div>

            <Select
              id={fieldId('locationId')}
              label={t('eventoGrupo.localizacao')}
              required
              placeholder={t('eventoGrupo.selecionarSala')}
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              hint={locationReady ? t('eventoGrupo.salaDisponivel') : t('criarGrupo.locaisMapa')}
              onChange={(event) => update('locationId', event.target.value)}
              onBlur={blur('locationId')}
            />

            <Textarea
              id={fieldId('description')}
              label={t('eventoGrupo.descricao')}
              required
              rows={3}
              placeholder={t('eventoGrupo.descricaoPlaceholder')}
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />
          </Card>

          <Card as="section" aria-labelledby="evento-nucleo-estado" className="create-event__form">
            <h2 id="evento-nucleo-estado" className="create-event__card-title">
              {t('eventoGrupo.estado')}
            </h2>
            <fieldset className="group-settings__options">
              <legend className="sr-only">{t('eventoGrupo.estado')}</legend>
              {PUBLISH_OPTIONS.map((option) => (
                <Radio
                  key={option.title}
                  name="publicacao"
                  checked={form.publicar === option.value}
                  className={['group-settings__option', form.publicar === option.value ? 'is-selected' : null]
                    .filter(Boolean)
                    .join(' ')}
                  onChange={() => update('publicar', option.value)}
                  label={
                    <span className="group-settings__option-text">
                      <span className="group-settings__option-title">{t(option.title)}</span>
                      <span className="group-settings__option-description">{t(option.description)}</span>
                    </span>
                  }
                />
              ))}
            </fieldset>
          </Card>

          <div className="create-event__actions">
            <Link to={back} className="btn btn--link btn--md">
              {t('envio.cancelar')}
            </Link>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => save(false)}>
              {t('formEventoAdmin.guardarRascunho')}
            </Button>
            <Button type="button" disabled={busy} onClick={() => save(true)}>
              {t('formEventoAdmin.publicar')}
            </Button>
          </div>
        </form>

        <Card as="section" aria-labelledby="evento-nucleo-preview" className="group-event__aside">
          <h2 id="evento-nucleo-preview" className="create-event__card-title">
            {t('eventoGrupo.preVisualizacao')}
          </h2>
          <div className="group-event__preview card" aria-hidden="true">
            <div className="group-event__preview-head">
              {form.date ? <DateBlock date={`${form.date}T00:00`} monthFirst /> : <span className="group-event__date-empty">—</span>}
              <Badge tone={form.publicar ? 'success' : 'warning'}>{form.publicar ? t('eventoGrupo.publicado') : t('eventoGrupo.rascunho')}</Badge>
            </div>
            <p className="group-event__preview-title">{form.title.trim() || t('formEventoAdmin.tituloPreview')}</p>
            <p className="group-event__preview-meta">
              {joinMeta(
                form.date ? formatDate(`${form.date}T00:00`) : t('eventoGrupo.data'),
                form.start || t('eventoGrupo.horaMinuscula'),
                location || t('formEventoAdmin.local'),
              )}
            </p>
            <p className="group-event__preview-meta">
              {joinMeta(capacity ? t('eventoGrupo.inscritosDe', { capacity }) : t('eventoGrupo.zeroInscritos'), group.name)}
            </p>
            <span className="btn btn--secondary btn--sm group-event__preview-button">{t('comum.inscreverMe')}</span>
          </div>
          <p className="create-event__muted group-event__note">
            {form.publicar
              ? t('eventoGrupo.notaPublicar')
              : t('eventoGrupo.notaRascunho')}
          </p>
        </Card>
      </div>
    </div>
  )
}

/** Página de novo evento de um grupo. */
function CreateGroupEventPage() {
  const { groupId = '' } = useParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  // Só quem gere o grupo pode criar eventos nele.
  const group = db && user ? grupoGerido(db, user, groupId) : null
  const { t } = useLanguage()
  useDocumentTitle(group ? t('eventoGrupo.tituloPagina', { name: group.name }) : t('eventoGrupo.tituloNucleo'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="create-event__muted">{t('grupo.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="create-event__muted">{t('comum.aCarregar')}</p>
  if (!group) return <NotFoundPage />

  return <GroupEventForm key={group.id} db={db} user={user} group={group} />
}

export default CreateGroupEventPage
