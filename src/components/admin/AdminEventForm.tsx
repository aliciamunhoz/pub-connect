import { useState } from 'react'
import type { DragEvent, FormEvent, ReactNode } from 'react'
import { Calendar } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import CoverUploadDialog from '../events/CoverUploadDialog'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Checkbox from '../ui/Checkbox'
import Chip from '../ui/Chip'
import Input from '../ui/Input'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import { EVENT_TYPE_TONE } from '../ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoEvento } from '../../data/resumos'
import { adminEventPath } from '../../data/eventosAdmin'
import { EVENT_TYPE_OPTIONS } from '../../data/formularioEvento'
import {
  CAMPOS_EVENTO_ADMIN,
  CAMPOS_RASCUNHO_ADMIN,
  PUBLICO_EVENTO,
  alternarPublicoEvento,
  contagemInteressados,
  inscritosAAvisar,
  criarEventoAdmin,
  editarEventoAdmin,
  formularioDoEventoAdmin,
  formularioEventoAdminVazio,
  interesseDoEvento,
  locaisParaEventos,
  metaDoEventoAdmin,
  organizadoresDisponiveis,
  validarEventoAdmin,
} from '../../data/formularioEventoAdmin'
import { contagemDoEvento } from '../../data/eventosNucleo'
import type { CampoEventoAdmin, ErrosEventoAdmin, EventoAdminForm } from '../../data/formularioEventoAdmin'
import { numero } from '../../data/notificacoesAdmin'
import { audienceLabel, interestLabel } from '../../i18n/labels'
import { tc } from '../../i18n/translate'
import type { MessageKey } from '../../i18n/translate'
import type { AcademicEvent, AppData, EventCover, EventType, User } from '../../types'
import { formatBytes } from '../../utils/format'
import '../../pages/estudante/OpportunitiesPage.css'
import '../../pages/admin/CreateOpportunityPage.css'
import './UserForm.css'
import './AdminEventForm.css'

/** Sem `event` o formulário cria um evento; com `event` edita-o. */
export type AdminEventFormProps = {
  db: AppData
  admin: User
  event?: AcademicEvent
}

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoEventoAdmin) => `evento-admin-${field}`

/** Diálogo de capa aberto (com os ficheiros largados, se houver) ou fechado. */
type Dialog = { files?: File[] } | null

/** Escolhe o texto no singular ou no plural, no idioma atual, com o número já formatado. */
function plural(count: number, one: MessageKey, many: MessageKey) {
  return tc(count, one, many, { count: numero(count) })
}

/** Pré-visualização do evento ao lado do formulário, atualizada enquanto se escreve. */
function EventPreview({ db, form, registered }: { db: AppData; form: EventoAdminForm; registered: number }) {
  const { t } = useLanguage()
  return (
    <Card as="article" className="opportunity-card opportunity-preview__card">
      <span className="opportunity-card__icon" aria-hidden="true">
        <Calendar size={24} strokeWidth={2} />
      </span>
      <div className="opportunity-card__body">
        <Chip tone={form.type ? EVENT_TYPE_TONE[form.type] : 'neutral'} className="opportunity-card__type">
          {form.type ? t(`tipoEvento.${form.type}`) : t('formEventoAdmin.tipoPreview')}
        </Chip>
        <h3 className="opportunity-card__title">{form.title.trim() || t('formEventoAdmin.tituloPreview')}</h3>
        <p className="opportunity-card__meta">{metaDoEventoAdmin(db, form, registered)}</p>
      </div>
    </Card>
  )
}

/** Grupo de campos na mesma linha (ex.: data e horas), com legenda e erro partilhados. */
function Group({
  legend,
  required,
  error,
  errorFor,
  children,
}: {
  legend: string
  required?: boolean
  error?: string
  errorFor: string
  children: ReactNode
}) {
  return (
    <fieldset className={['admin-event__group', error ? 'field--error' : null].filter(Boolean).join(' ')}>
      <legend className="field__label">
        {legend}
        {required && ' *'}
      </legend>
      <div className="admin-event__inline">{children}</div>
      {error && (
        <p className="field__error" id={`${errorFor}-error`} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}

/**
 * Formulário de criação/edição de evento do administrador.
 * Valida enquanto se escreve, mostra os erros depois de o campo perder o foco ou de submeter, e no fim abre o resumo do que foi gravado.
 */
function AdminEventForm({ db, admin, event }: AdminEventFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const saved = useSavedSummary()
  const { t, tc } = useLanguage()
  const editing = !!event
  // Tipos de evento no idioma atual (o valor guardado continua a ser o código do tipo).
  const typeOptions = EVENT_TYPE_OPTIONS.map((item) => ({ value: item.value, label: t(`tipoEvento.${item.value}`) }))
  const [form, setForm] = useState<EventoAdminForm>(() =>
    event ? formularioDoEventoAdmin(event) : formularioEventoAdminVazio(),
  )
  const [cover, setCover] = useState<EventCover | null>(event?.cover ?? null)
  const [touched, setTouched] = useState<Partial<Record<CampoEventoAdmin, boolean>>>({})
  const [submitted, setSubmitted] = useState<'publicar' | 'rascunho' | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dropping, setDropping] = useState(false)
  const [organizers] = useState(() => organizadoresDisponiveis(db))
  const [locations] = useState(() => locaisParaEventos(db))

  const errors = validarEventoAdmin(db, form, event)
  // Depois de tentar submeter, mostra os erros de todos os campos obrigatórios dessa ação.
  const visible = submitted === 'publicar' ? CAMPOS_EVENTO_ADMIN : submitted === 'rascunho' ? CAMPOS_RASCUNHO_ADMIN : []
  // Um erro só aparece depois de o campo perder o foco ou de submeter, para não assustar enquanto se escreve.
  const shown = (field: CampoEventoAdmin) => (touched[field] || visible.includes(field) ? errors[field] : undefined)
  const interest = interesseDoEvento(form, event)
  const registered = event?.registered ?? 0
  // Quem é mesmo avisado ao gravar, contado nas inscrições (os campos `registered`/`waitlist` são só números mostrados).
  const counts = event ? contagemDoEvento(db, event.id) : null
  const toNotify = counts ? counts.confirmados + counts.pendentes : 0
  const toNotifyWaitlist = counts?.listaEspera ?? 0
  const published = event?.status === 'publicado'
  // Interessados avisados: num evento publicado não conta quem já está inscrito (esses recebem o aviso da alteração).
  const interested = contagemInteressados(db, interest, published && event ? new Set(inscritosAAvisar(db, event.id)) : new Set())
  // Na confirmação da edição: interessados que também vão ser avisados (só com a opção ligada).
  const interestedToNotify = form.notify && interest ? interested : 0
  const back = event ? adminEventPath(event.id) : '/admin/eventos'

  const update = <K extends keyof EventoAdminForm>(key: K, value: EventoAdminForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    // Selects e datas validam logo ao mudar, porque não há "escrever a meio".
    if (['type', 'organizer', 'locationId', 'date', 'deadlineDate'].includes(key)) {
      const field = (key === 'deadlineDate' ? 'deadline' : key) as CampoEventoAdmin
      setTouched((current) => ({ ...current, [field]: true }))
    }
  }

  const blur = (field: CampoEventoAdmin) => () => setTouched((current) => ({ ...current, [field]: true }))

  const fail = (current: ErrosEventoAdmin, required: CampoEventoAdmin[], message: string) => {
    const first = required.find((field) => current[field])
    if (!first) return false
    document.getElementById(fieldId(first))?.focus()
    toast.info(message)
    return true
  }

  const create = async (rascunho: boolean) => {
    setSubmitted(rascunho ? 'rascunho' : 'publicar')
    const required = rascunho ? CAMPOS_RASCUNHO_ADMIN : CAMPOS_EVENTO_ADMIN
    const message = rascunho
      ? t('formEventoAdmin.rascunhoIncompleto')
      : t('formEventoAdmin.corrigePublicar')
    if (fail(errors, required, message)) return
    setBusy(true)
    try {
      const result = await criarEventoAdmin(admin.id, form, cover, rascunho)
      // Vai para o evento e abre o resumo do que foi gravado (o modal sobrevive à navegação).
      navigate(adminEventPath(result.event.id))
      saved.show({
        title: rascunho ? t('formEventoAdmin.rascunhoGuardado') : t('formEventoAdmin.publicado'),
        description: rascunho
          ? t('formEventoAdmin.ficaRascunhos')
          : result.notified > 0
            ? plural(result.notified, 'formEventoAdmin.naAgendaAvisados.um', 'formEventoAdmin.naAgendaAvisados.varios')
            : t('formEventoAdmin.naAgenda'),
        summary: resumoEvento(result.event),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formEventoAdmin.erroGuardar'))
      setBusy(false)
    }
  }

  const requestSave = () => {
    setSubmitted('publicar')
    const required = event?.status === 'rascunho' ? CAMPOS_RASCUNHO_ADMIN : CAMPOS_EVENTO_ADMIN
    if (fail(errors, required, t('formEventoAdmin.corrigeGuardar'))) return
    // Num evento existente, pede confirmação antes de guardar (os inscritos vão ser avisados).
    setConfirming(true)
  }

  const save = async () => {
    if (!event) return
    setBusy(true)
    try {
      const result = await editarEventoAdmin(admin.id, event.id, form, cover)
      const parts = [result.event.title]
      if (result.alerted > 0) parts.push(plural(result.alerted, 'formEventoAdmin.inscritosAvisados.um', 'formEventoAdmin.inscritosAvisados.varios'))
      if (result.notified > 0) parts.push(plural(result.notified, 'formEventoAdmin.interessadosAvisados.um', 'formEventoAdmin.interessadosAvisados.varios'))
      navigate(adminEventPath(event.id))
      saved.show({
        title: t('formEventoAdmin.alteracoesGuardadas'),
        description: parts.join(' · '),
        before: resumoEvento(event),
        summary: resumoEvento(result.event),
      })
    } catch (err) {
      setConfirming(false)
      toast.info(err instanceof Error ? err.message : t('formEventoAdmin.erroAlteracoes'))
      setBusy(false)
    }
  }

  const submit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault()
    if (editing) requestSave()
    else create(false)
  }

  const applyCover = (value: EventCover) => {
    const previous = cover
    setCover(value)
    setDialog(null)
    toast.show(t('formEventoAdmin.cartazCarregado'), {
      tone: 'success',
      duration: 6000,
      action: { label: t('formEventoAdmin.anular'), onClick: () => setCover(previous) },
    })
  }

  const removeCover = () => {
    const previous = cover
    setCover(null)
    toast.show(t('formEventoAdmin.cartazRemovido'), {
      tone: 'info',
      duration: 6000,
      action: { label: t('formEventoAdmin.anular'), onClick: () => setCover(previous) },
    })
  }

  const dropCover = (dragEvent: DragEvent<HTMLButtonElement>) => {
    dragEvent.preventDefault()
    setDropping(false)
    const files = Array.from(dragEvent.dataTransfer.files)
    if (files.length > 0) setDialog({ files })
  }

  const whenError = shown('date') ?? shown('start') ?? shown('end')
  const whenField: CampoEventoAdmin = shown('date') ? 'date' : shown('start') ? 'start' : 'end'
  const subtitle = editing
    ? published
      ? toNotify > 0
        ? toNotifyWaitlist > 0
          ? tc(toNotify, 'formEventoAdmin.subComunicadasEspera.um', 'formEventoAdmin.subComunicadasEspera.varios', { count: numero(toNotify) })
          : tc(toNotify, 'formEventoAdmin.subComunicadas.um', 'formEventoAdmin.subComunicadas.varios', { count: numero(toNotify) })
        : t('formEventoAdmin.subGuardadas')
      : t('formEventoAdmin.subGuardadas')
    : t('formEventoAdmin.subPublicado')

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/eventos">{t('adminEventos.titulo')}</Link>
          </li>
          {event && (
            <li>
              <Link to={adminEventPath(event.id)}>{event.title}</Link>
            </li>
          )}
          <li aria-current="page">{editing ? t('formEventoAdmin.editar') : t('adminEventos.criarTitulo')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{editing ? t('adminEventos.editarEvento') : t('adminEventos.criarTitulo')}</h1>
        <p className="user-form__subtitle">{subtitle}</p>
      </header>

      <div className="user-form__layout opportunity-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="evento-admin-detalhes">
          <form className="user-form__card" noValidate onSubmit={submit}>
            <h2 id="evento-admin-detalhes" className="user-form__card-title">
              {t('formEventoAdmin.detalhes')}
            </h2>
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('type')}
                label={t('formEventoAdmin.tipo')}
                required
                placeholder={t('formEventoAdmin.escolheTipo')}
                options={typeOptions}
                value={form.type}
                error={shown('type')}
                onChange={(changeEvent) => update('type', changeEvent.target.value as EventType)}
                onBlur={blur('type')}
              />
              <Select
                id={fieldId('organizer')}
                label={t('formEventoAdmin.organizador')}
                required
                placeholder={t('formEventoAdmin.escolheOrganizador')}
                options={organizers.map((value) => ({ value, label: value }))}
                value={form.organizer}
                error={shown('organizer')}
                onChange={(changeEvent) => update('organizer', changeEvent.target.value)}
                onBlur={blur('organizer')}
              />
            </div>
            <Input
              id={fieldId('title')}
              label={t('formEventoAdmin.titulo')}
              required
              placeholder={t('formEventoAdmin.tituloPlaceholder')}
              value={form.title}
              error={shown('title')}
              onChange={(changeEvent) => update('title', changeEvent.target.value)}
              onBlur={blur('title')}
            />
            <Textarea
              id={fieldId('description')}
              label={t('formEventoAdmin.descricao')}
              required
              rows={4}
              placeholder={t('formEventoAdmin.descricaoPlaceholder')}
              value={form.description}
              error={shown('description')}
              onChange={(changeEvent) => update('description', changeEvent.target.value)}
              onBlur={blur('description')}
            />
            <div className="user-form__row user-form__row--2">
              <Group legend={t('formEventoAdmin.dataHora')} required error={whenError} errorFor={fieldId(whenField)}>
                <input
                  id={fieldId('date')}
                  type="date"
                  className="field__control admin-event__date"
                  aria-label={t('formEventoAdmin.dataEvento')}
                  aria-invalid={shown('date') ? true : undefined}
                  aria-describedby={shown('date') ? `${fieldId('date')}-error` : undefined}
                  value={form.date}
                  onChange={(changeEvent) => update('date', changeEvent.target.value)}
                  onBlur={blur('date')}
                />
                <input
                  id={fieldId('start')}
                  type="time"
                  className="field__control"
                  aria-label={t('formEventoAdmin.horaInicio')}
                  aria-invalid={shown('start') ? true : undefined}
                  aria-describedby={shown('start') ? `${fieldId('start')}-error` : undefined}
                  value={form.start}
                  onChange={(changeEvent) => update('start', changeEvent.target.value)}
                  onBlur={blur('start')}
                />
                <span className="admin-event__dash" aria-hidden="true">
                  –
                </span>
                <input
                  id={fieldId('end')}
                  type="time"
                  className="field__control"
                  aria-label={t('formEventoAdmin.horaFim')}
                  aria-invalid={shown('end') ? true : undefined}
                  aria-describedby={shown('end') ? `${fieldId('end')}-error` : undefined}
                  value={form.end}
                  onChange={(changeEvent) => update('end', changeEvent.target.value)}
                  onBlur={blur('end')}
                />
              </Group>
              <Select
                id={fieldId('locationId')}
                label={t('formEventoAdmin.local')}
                required
                placeholder={t('formEventoAdmin.escolheLocal')}
                options={locations}
                value={form.locationId}
                error={shown('locationId')}
                onChange={(changeEvent) => update('locationId', changeEvent.target.value)}
                onBlur={blur('locationId')}
              />
            </div>
            <div className="user-form__row user-form__row--2">
              <Input
                id={fieldId('capacity')}
                label={t('formEventoAdmin.capacidade')}
                required
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder={t('formEventoAdmin.capacidadePlaceholder')}
                value={form.capacity}
                error={shown('capacity')}
                onChange={(changeEvent) => update('capacity', changeEvent.target.value)}
                onBlur={blur('capacity')}
              />
              <Group legend={t('formEventoAdmin.inscricoesAte')} error={shown('deadline')} errorFor={fieldId('deadline')}>
                <input
                  id={fieldId('deadline')}
                  type="date"
                  className="field__control admin-event__date"
                  aria-label={t('formEventoAdmin.dataLimite')}
                  aria-invalid={shown('deadline') ? true : undefined}
                  aria-describedby={shown('deadline') ? `${fieldId('deadline')}-error` : undefined}
                  max={form.date || undefined}
                  value={form.deadlineDate}
                  onChange={(changeEvent) => update('deadlineDate', changeEvent.target.value)}
                  onBlur={blur('deadline')}
                />
                <input
                  type="time"
                  className="field__control"
                  aria-label={t('formEventoAdmin.horaLimite')}
                  value={form.deadlineTime}
                  placeholder="23:59"
                  onChange={(changeEvent) => update('deadlineTime', changeEvent.target.value)}
                  onBlur={blur('deadline')}
                />
              </Group>
            </div>

            <div className="admin-event__cover-field">
              <span className="field__label" id="evento-admin-cartaz">
                {t('formEventoAdmin.cartaz')}
              </span>
              {cover ? (
                <div className="admin-event__cover">
                  <img src={cover.src} alt={cover.alt} className="admin-event__cover-image" />
                  <div className="admin-event__cover-bar">
                    <span className="admin-event__cover-meta">
                      {cover.fileName} · {formatBytes(cover.sizeBytes)}
                    </span>
                    <div className="admin-event__cover-actions">
                      <button type="button" className="admin-event__link" onClick={() => setDialog({})}>
                        {t('formEventoAdmin.substituir')}
                      </button>
                      <button type="button" className="admin-event__link" onClick={removeCover}>
                        {t('formEventoAdmin.remover')}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  aria-describedby="evento-admin-cartaz"
                  className={['admin-event__dropzone', dropping ? 'is-dragging' : null].filter(Boolean).join(' ')}
                  onClick={() => setDialog({})}
                  onDragOver={(dragEvent) => {
                    dragEvent.preventDefault()
                    setDropping(true)
                  }}
                  onDragLeave={() => setDropping(false)}
                  onDrop={dropCover}
                >
                  {t('formEventoAdmin.arrastar')}
                </button>
              )}
            </div>

            <fieldset className="user-form__fieldset">
              <legend className="user-form__legend">{t('formEventoAdmin.publicoAlvo')}</legend>
              <div className="user-form__chips">
                {PUBLICO_EVENTO.map((option) => (
                  <Chip
                    key={option}
                    active={form.audience.includes(option)}
                    onClick={() => update('audience', alternarPublicoEvento(form.audience, option))}
                  >
                    {audienceLabel(option)}
                  </Chip>
                ))}
              </div>
            </fieldset>

            <div className="admin-event__checks">
              <Checkbox
                label={t('formEventoAdmin.validacao')}
                checked={form.requiresValidation}
                onChange={(changeEvent) => update('requiresValidation', changeEvent.target.checked)}
              />
              {interest && (
                <Checkbox
                  label={t('formEventoAdmin.notificarInteresse', { interest: interestLabel(interest), count: numero(interested) })}
                  checked={form.notify}
                  onChange={(changeEvent) => update('notify', changeEvent.target.checked)}
                />
              )}
            </div>

            <div className="user-form__actions">
              {editing ? (
                <>
                  <Link to={back} className="btn btn--secondary btn--md">
                    {t('envio.cancelar')}
                  </Link>
                  <Button type="submit" disabled={busy}>
                    {t('formEventoAdmin.guardarAlteracoes')}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="submit" disabled={busy}>
                    {t('formEventoAdmin.publicar')}
                  </Button>
                  <Button variant="secondary" disabled={busy} onClick={() => create(true)}>
                    {t('formEventoAdmin.guardarRascunho')}
                  </Button>
                </>
              )}
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card opportunity-preview" aria-labelledby="evento-admin-previsualizacao">
          <h2 id="evento-admin-previsualizacao" className="user-form__card-title">
            {t('envio.preVisualizacao')}
          </h2>
          <EventPreview db={db} form={form} registered={registered} />
        </Card>
      </div>

      {dialog && (
        <CoverUploadDialog initialFiles={dialog.files} onClose={() => setDialog(null)} onConfirm={applyCover} />
      )}

      {event && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          icon="!"
          title={t('formEventoAdmin.confirmarTitulo')}
          description={
            published
              ? `${t('formEventoAdmin.confirmarPublicado', {
                  title: form.title.trim(),
                  // Quem vai ser avisado: inscritos e, se houver, a lista de espera.
                  who:
                    toNotify > 0
                      ? toNotifyWaitlist > 0
                        ? t('formEventoAdmin.avisadosInscritosEspera', { count: numero(toNotify), waitlist: numero(toNotifyWaitlist) })
                        : tc(toNotify, 'formEventoAdmin.avisadosInscritos.um', 'formEventoAdmin.avisadosInscritos.varios', { count: numero(toNotify) })
                      : t('formEventoAdmin.semInscritos'),
                })}${
                  interestedToNotify > 0
                    ? ` ${tc(interestedToNotify, 'formEventoAdmin.interessadosTambem.um', 'formEventoAdmin.interessadosTambem.varios', {
                        count: numero(interestedToNotify),
                      })}`
                    : ''
                }`
              : t('formEventoAdmin.confirmarNaoPublicado', { title: form.title.trim() })
          }
          actions={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                {t('formEventoAdmin.continuarEditar')}
              </Button>
              <Button disabled={busy} onClick={save}>
                {busy ? t('formEventoAdmin.aGuardar') : t('formEventoAdmin.guardarAlteracoes')}
              </Button>
            </>
          }
        />
      )}
    </div>
  )
}

export default AdminEventForm
