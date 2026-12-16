import { useId, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import Chip from '../../components/ui/Chip'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import SavedSummary from '../../components/ui/SavedSummary'
import SegmentedControl from '../../components/ui/SegmentedControl'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import {
  CAMPOS_GRUPO,
  CAMPOS_RASCUNHO_GRUPO,
  FREQUENCY_OPTIONS,
  GROUP_TYPE_OPTIONS,
  NAME_MAX,
  VISIBILITY_OPTIONS,
  WEEKDAY_OPTIONS,
  YEAR_OPTIONS,
  checklistGrupo,
  formularioDoGrupo,
  formularioGrupoVazio,
  horarioLabel,
  iniciaisDoGrupo,
  pesquisarEstudantes,
  validarGrupo,
} from '../../data/formularioGrupo'
import type { CampoGrupo, ErrosGrupo, GrupoForm } from '../../data/formularioGrupo'
import { atualizarRascunhoGrupo, criarGrupo, rascunhoGrupoDe } from '../../data/gruposOrganizador'
import { cursosDisponiveis } from '../../data/perfil'
import { resumoGrupo } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData, Group, User } from '../../types'
import { t, tc } from '../../i18n/translate'
import { joinMeta } from '../../utils/format'
import '../../components/groups/GroupCard.css'
import NotFoundPage from '../NotFoundPage'
import './CreateEventPage.css'
import './CreateGroupPage.css'

/** Campos que já perderam o foco (para mostrar os erros). */
type Touched = Partial<Record<CampoGrupo, boolean>>

/** Com `draft` continua um rascunho; `submittedGroup` mostra a confirmação de submissão. */
type GroupFormProps = {
  db: AppData
  user: User
  draft: Group | null
  submittedGroup: Group | null
}

/** Página dos grupos do organizador. */
const GROUPS_PATH = '/organizador/grupos'

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoGrupo) => `grupo-${field}`

/** Foca o primeiro campo da lista que tenha erro. */
function focusFirst(errors: ErrosGrupo, fields: CampoGrupo[]) {
  const first = fields.find((field) => errors[field])
  // Leva o foco ao primeiro campo com erro, pela ordem do formulário.
  if (first) document.getElementById(fieldId(first))?.focus()
}

/** Texto dos membros na pré-visualização, ex.: "3 de 20 membros". */
function membersPreview(count: number, limit: string) {
  const max = Number(limit)
  // Com limite válido mostra "N de M membros".
  if (limit.trim() && Number.isInteger(max) && max > 0) return t('criarGrupo.membrosDe', { count, max })
  return tc(count, 'comum.membros.um', 'comum.membros.varios')
}

/** Pré-visualização do cartão do grupo. */
function GroupPreview({ db, form }: { db: AppData; form: GrupoForm }) {
  const name = form.name.trim()
  const location = db.locations.find((item) => item.id === form.locationId)
  const schedule = joinMeta(horarioLabel(form), location?.name ?? null, form.online ? t('criarGrupo.online') : null)

  return (
    <div className="create-group__preview card group-card" aria-hidden="true">
      <div className="group-card__head">
        <span className="group-card__avatar">{name ? iniciaisDoGrupo(name) : '—'}</span>
        <Chip tone="accent">{form.type ? t(`tipoGrupo.${form.type}`) : t('criarGrupo.tipo')}</Chip>
      </div>
      <p className="group-card__title">{name || t('formGrupoAdmin.nomePreview')}</p>
      <p className="group-card__description">{schedule || t('criarGrupo.diaHoraLocal')}</p>
      <div className="group-card__footer">
        <span className="group-card__members">{membersPreview(form.invitedIds.length, form.memberLimit)}</span>
        <span className="btn btn--primary btn--sm">{t('grupos.aderir')}</span>
      </div>
    </div>
  )
}

/** Formulário de novo grupo: dados, horário, sala, convites e regras de adesão. */
function GroupForm({ db, user, draft, submittedGroup }: GroupFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirmation = useSavedSummary()
  const { language } = useLanguage()
  const tagInputId = useId()
  const searchId = useId()
  const visibilityLabelId = useId()
  const [form, setForm] = useState<GrupoForm>(() => (draft ? formularioDoGrupo(draft) : formularioGrupoVazio()))
  const [touched, setTouched] = useState<Touched>({})
  const [submitted, setSubmitted] = useState<'rascunho' | 'submeter' | null>(null)
  const [busy, setBusy] = useState(false)
  const [addingTag, setAddingTag] = useState(false)
  const [tagDraft, setTagDraft] = useState('')
  const [query, setQuery] = useState('')

  const errors = validarGrupo(db, form, draft?.id ?? submittedGroup?.id)
  // Erros visíveis depois de tentar gravar: todos ao submeter, só os mínimos num rascunho.
  const visibleFields = submitted === 'submeter' ? CAMPOS_GRUPO : submitted === 'rascunho' ? CAMPOS_RASCUNHO_GRUPO : []
  const shown = (field: CampoGrupo) => (touched[field] || visibleFields.includes(field) ? errors[field] : undefined)
  const checklist = checklistGrupo(errors)

  const courseOptions = cursosDisponiveis(db, form.course).map((course) => ({ value: course, label: course }))
  const locationOptions = db.locations
    .filter((location) => ['bibliotecas', 'salas', 'edificios', 'estudo'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
  const schedule = horarioLabel(form)
  // Com local e horário válidos, a dica confirma a disponibilidade da sala.
  const locationHint =
    form.locationId && schedule && !errors.locationId
      ? t('criarGrupo.salaDisponivel', {
          // Em português o horário entra a meio da frase ("às terças…"), por isso começa em minúscula.
          schedule: language === 'pt' ? `${schedule.charAt(0).toLowerCase()}${schedule.slice(1)}` : schedule,
        })
      : t('criarGrupo.locaisMapa')

  // Convidados como utilizadores (ignora ids que já não existem).
  const invited = form.invitedIds
    .map((id) => db.users.find((item) => item.id === id))
    .filter((item): item is User => !!item)
  const results = pesquisarEstudantes(db, query, form.invitedIds)

  const update = <K extends keyof GrupoForm>(key: K, value: GrupoForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    // Escolhas em listas e caixas contam logo como tocadas.
    if (['type', 'frequency', 'weekday', 'locationId', 'rulesAccepted'].includes(key)) {
      setTouched((current) => ({ ...current, [key]: true }))
    }
  }

  const blur = (field: CampoGrupo) => () => setTouched((current) => ({ ...current, [field]: true }))

  const addTag = () => {
    const tag = tagDraft.trim()
    // Ignora etiquetas vazias ou repetidas (sem ligar a maiúsculas).
    if (tag && !form.tags.some((item) => item.toLowerCase() === tag.toLowerCase())) update('tags', [...form.tags, tag])
    setTagDraft('')
    setAddingTag(false)
  }

  const tagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter adiciona sem submeter o formulário; Esc cancela.
    if (event.key === 'Enter') {
      event.preventDefault()
      addTag()
    }
    if (event.key === 'Escape') {
      setTagDraft('')
      setAddingTag(false)
    }
  }

  const invite = (id: string) => {
    update('invitedIds', [...form.invitedIds, id])
    setQuery('')
    // Limpa a pesquisa e volta ao campo, para convidar o próximo.
    document.getElementById(searchId)?.focus()
  }

  const save = async (mode: 'rascunho' | 'submeter') => {
    setSubmitted(mode)
    const required = mode === 'submeter' ? CAMPOS_GRUPO : CAMPOS_RASCUNHO_GRUPO
    if (required.some((field) => errors[field])) {
      focusFirst(errors, required)
      toast.info(
        mode === 'submeter'
          ? t('criarGrupo.corrigeSubmeter')
          : t('criarGrupo.rascunhoIncompleto'),
      )
      return
    }
    setBusy(true)
    try {
      const rascunho = mode === 'rascunho'
      // Continua o rascunho aberto ou cria um grupo novo.
      const saved = draft
        ? await atualizarRascunhoGrupo(user.id, draft.id, form, rascunho)
        : await criarGrupo(user.id, form, rascunho)
      if (rascunho) {
        confirmation.show({
          title: t('formEventoAdmin.rascunhoGuardado'),
          description: t('criarGrupo.ficaRascunhos'),
          before: draft ? resumoGrupo(db, draft) : undefined,
          summary: resumoGrupo(db, saved),
          closeLabel: t('formEventoAdmin.continuarEditar'),
        })
        // Um rascunho novo passa a ter URL próprio, para continuar mais tarde.
        if (!draft) navigate(`/organizador/grupos/novo?rascunho=${encodeURIComponent(saved.id)}`, { replace: true })
      } else {
        // Ao submeter, a página mostra a confirmação (id no estado da navegação).
        navigate('/organizador/grupos/novo', { replace: true, state: { submetido: saved.id } })
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formGrupoAdmin.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save('submeter')
  }

  return (
    <div className="create-event create-group">
      <nav className="create-event__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to={GROUPS_PATH}>{t('adminGrupos.titulo')}</Link>
          </li>
          <li aria-current="page">{t('criarGrupo.titulo')}</li>
        </ol>
      </nav>

      <header className="create-event__header">
        <h1 className="create-event__title">{t('criarGrupo.titulo')}</h1>
        <p className="create-event__muted">
          {t('criarGrupo.subtitulo')}
        </p>
      </header>

      <div className="create-event__layout">
        <form className="create-group__form" noValidate onSubmit={submit}>
          <Card as="section" aria-labelledby="criar-grupo-info" className="create-event__form">
            <h2 id="criar-grupo-info" className="create-event__card-title">
              {t('criarGrupo.informacao')}
            </h2>

            <Input
              id={fieldId('name')}
              label={t('formGrupoAdmin.nome')}
              required
              maxLength={NAME_MAX}
              placeholder={t('criarGrupo.nomePlaceholder')}
              value={form.name}
              error={shown('name')}
              hint={`${form.name.length}/${NAME_MAX} caracteres`}
              onChange={(event) => update('name', event.target.value)}
              onBlur={blur('name')}
            />

            <div className="create-event__row create-event__row--2">
              <Select
                id={fieldId('type')}
                label={t('criarGrupo.tipo')}
                required
                placeholder={t('criarGrupo.selecionarTipo')}
                options={GROUP_TYPE_OPTIONS.map((item) => ({ value: item.value, label: t(`tipoGrupo.${item.value}`) }))}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as GrupoForm['type'])}
                onBlur={blur('type')}
              />
              <Input
                id={fieldId('topic')}
                label={t('criarGrupo.tema')}
                required
                placeholder={t('criarGrupo.temaPlaceholder')}
                value={form.topic}
                error={shown('topic')}
                onChange={(event) => update('topic', event.target.value)}
                onBlur={blur('topic')}
              />
            </div>

            <div className="create-event__row create-event__row--2">
              <Select
                label={t('criarGrupo.curso')}
                placeholder={t('formGrupoAdmin.todosCursos')}
                options={courseOptions}
                value={form.course}
                onChange={(event) => update('course', event.target.value)}
              />
              <Select
                label={t('criarGrupo.ano')}
                placeholder={t('criarGrupo.todosAnos')}
                options={YEAR_OPTIONS}
                value={form.year}
                onChange={(event) => update('year', event.target.value)}
              />
            </div>

            <Textarea
              id={fieldId('description')}
              label={t('formEventoAdmin.descricao')}
              required
              rows={3}
              placeholder={t('criarGrupo.descricaoPlaceholder')}
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />

            <div className="create-group__field">
              <span className="field__label" id={`${tagInputId}-label`}>
                {t('criarGrupo.etiquetas')}
              </span>
              <ul className="create-group__chips" aria-labelledby={`${tagInputId}-label`}>
                {form.tags.map((tag) => (
                  <li key={tag} className="create-group__chip">
                    {tag}
                    <button
                      type="button"
                      className="create-group__chip-remove"
                      aria-label={t('criarGrupo.removerEtiqueta', { tag })}
                      onClick={() => update('tags', form.tags.filter((item) => item !== tag))}
                    >
                      <X size={12} strokeWidth={2.5} aria-hidden="true" />
                    </button>
                  </li>
                ))}
                <li>
                  {addingTag ? (
                    <input
                      id={tagInputId}
                      className="create-group__tag-input"
                      aria-label={t('criarGrupo.novaEtiqueta')}
                      placeholder={t('criarGrupo.novaEtiqueta')}
                      maxLength={30}
                      autoFocus
                      value={tagDraft}
                      onChange={(event) => setTagDraft(event.target.value)}
                      onKeyDown={tagKeyDown}
                      onBlur={addTag}
                    />
                  ) : (
                    <button type="button" className="create-group__chip-add" onClick={() => setAddingTag(true)}>
                      {t('criarGrupo.adicionar')}
                    </button>
                  )}
                </li>
              </ul>
            </div>
          </Card>

          <Card as="section" aria-labelledby="criar-grupo-encontros" className="create-event__form">
            <h2 id="criar-grupo-encontros" className="create-event__card-title">
              {t('criarGrupo.encontros')}
            </h2>

            <div className="create-event__row create-event__row--3">
              <Select
                id={fieldId('frequency')}
                label={t('criarGrupo.frequencia')}
                required
                placeholder={t('criarGrupo.selecionar')}
                options={FREQUENCY_OPTIONS}
                value={form.frequency}
                error={shown('frequency')}
                onChange={(event) => update('frequency', event.target.value as GrupoForm['frequency'])}
                onBlur={blur('frequency')}
              />
              <Select
                id={fieldId('weekday')}
                label={t('criarGrupo.dia')}
                required
                placeholder={t('criarGrupo.selecionarDia')}
                options={WEEKDAY_OPTIONS}
                value={form.weekday}
                error={shown('weekday')}
                onChange={(event) => update('weekday', event.target.value)}
                onBlur={blur('weekday')}
              />
              <Input
                id={fieldId('time')}
                label={t('criarGrupo.hora')}
                required
                type="time"
                value={form.time}
                error={shown('time')}
                onChange={(event) => update('time', event.target.value)}
                onBlur={blur('time')}
              />
            </div>

            <Select
              id={fieldId('locationId')}
              label={t('criarGrupo.local')}
              required
              placeholder={t('criarGrupo.selecionarLocal')}
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              hint={locationHint}
              onChange={(event) => update('locationId', event.target.value)}
              onBlur={blur('locationId')}
            />

            <Toggle
              label={t('criarGrupo.tambemOnline')}
              checked={form.online}
              onChange={(event) => update('online', event.target.checked)}
            />

            {form.online && (
              <Input
                id={fieldId('onlineUrl')}
                label={t('criarGrupo.link')}
                required
                type="url"
                inputMode="url"
                placeholder="https://"
                value={form.onlineUrl}
                error={shown('onlineUrl')}
                onChange={(event) => update('onlineUrl', event.target.value)}
                onBlur={blur('onlineUrl')}
              />
            )}
          </Card>

          <Card as="section" aria-labelledby="criar-grupo-membros" className="create-event__form">
            <h2 id="criar-grupo-membros" className="create-event__card-title">
              {t('criarGrupo.membrosPrivacidade')}
            </h2>

            <div className="create-event__row create-event__row--2">
              <Input
                id={fieldId('memberLimit')}
                label={t('criarGrupo.limite')}
                type="number"
                inputMode="numeric"
                min={2}
                step={1}
                placeholder={t('formGrupoAdmin.semLimite')}
                value={form.memberLimit}
                error={shown('memberLimit')}
                onChange={(event) => update('memberLimit', event.target.value)}
                onBlur={blur('memberLimit')}
              />
              <div className="create-group__field">
                <span className="field__label" id={visibilityLabelId}>
                  {t('criarGrupo.visibilidade')}
                </span>
                <SegmentedControl
                  options={VISIBILITY_OPTIONS}
                  value={form.visibility}
                  onChange={(value) => update('visibility', value)}
                  labelledBy={visibilityLabelId}
                />
              </div>
            </div>

            <Toggle
              label={t('criarGrupo.minhaAprovacao')}
              checked={form.requiresApproval}
              onChange={(event) => update('requiresApproval', event.target.checked)}
            />

            <div className="create-group__field">
              <Input
                id={searchId}
                label={t('criarGrupo.convidar')}
                type="search"
                autoComplete="off"
                placeholder={t('criarGrupo.convidarPlaceholder')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    if (results[0]) invite(results[0].id)
                  }
                }}
              />
              {query.trim() && (
                <ul className="create-group__results" aria-label={t('criarGrupo.encontrados')}>
                  {results.length === 0 ? (
                    <li className="create-group__empty">{t('criarGrupo.nenhumEstudante')}</li>
                  ) : (
                    results.map((student) => (
                      <li key={student.id}>
                        <button type="button" className="create-group__result" onClick={() => invite(student.id)}>
                          <span className="create-group__result-name">{student.name}</span>
                          <span className="create-group__result-email">{student.email}</span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
              {invited.length > 0 && (
                <ul className="create-group__chips" aria-label={t('criarGrupo.convidados')}>
                  {invited.map((student) => (
                    <li key={student.id} className="create-group__chip">
                      {student.name}
                      <button
                        type="button"
                        className="create-group__chip-remove"
                        aria-label={t('criarGrupo.removerConvite', { name: student.name })}
                        onClick={() => update('invitedIds', form.invitedIds.filter((id) => id !== student.id))}
                      >
                        <X size={12} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="create-group__rules">
              <Checkbox
                id={fieldId('rulesAccepted')}
                label={t('criarGrupo.regras')}
                checked={form.rulesAccepted}
                aria-invalid={shown('rulesAccepted') ? true : undefined}
                aria-describedby={shown('rulesAccepted') ? `${fieldId('rulesAccepted')}-error` : undefined}
                onChange={(event) => update('rulesAccepted', event.target.checked)}
              />
              {shown('rulesAccepted') && (
                <p id={`${fieldId('rulesAccepted')}-error`} className="field__error" role="alert">
                  {shown('rulesAccepted')}
                </p>
              )}
            </div>
          </Card>

          <div className="create-event__actions">
            <Link to={GROUPS_PATH} className="btn btn--link btn--md">
              {t('envio.cancelar')}
            </Link>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => save('rascunho')}>
              {t('formEventoAdmin.guardarRascunho')}
            </Button>
            <Button type="submit" disabled={busy}>
              {t('criarGrupo.submeter')}
            </Button>
          </div>
        </form>

        <div className="create-event__aside">
          <Card as="section" aria-labelledby="criar-grupo-preview">
            <h2 id="criar-grupo-preview" className="create-event__card-title">
              {t('envio.preVisualizacao')}
            </h2>
            <GroupPreview db={db} form={form} />
          </Card>

          <Card as="section" aria-labelledby="criar-grupo-checklist">
            <h2 id="criar-grupo-checklist" className="create-event__card-title">
              {t('criarGrupo.checklist')}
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

          <Card as="section" aria-labelledby="criar-grupo-como">
            <h2 id="criar-grupo-como" className="create-event__card-title">
              {t('criarGrupo.comoFunciona')}
            </h2>
            <ol className="create-group__steps">
              <li>{t('criarGrupo.passo1')}</li>
              <li>{t('criarGrupo.passo2')}</li>
              <li>{t('criarGrupo.passo3')}</li>
            </ol>
          </Card>
        </div>
      </div>

      <Modal
        open={!!submittedGroup}
        onClose={() => navigate(GROUPS_PATH)}
        icon="OK"
        title={t('criarGrupo.submetido')}
        description={
          submittedGroup &&
          t('criarGrupo.submetidoTexto', { name: submittedGroup.name })
        }
        actions={
          <>
            <Link to={`${GROUPS_PATH}?separador=meus`} className="btn btn--secondary btn--md">
              {t('criarGrupo.verMeus')}
            </Link>
            <Link to={GROUPS_PATH} className="btn btn--primary btn--md">
              {t('criarGrupo.voltar')}
            </Link>
          </>
        }
      >
        {submittedGroup && <SavedSummary summary={resumoGrupo(db, submittedGroup)} />}
      </Modal>
    </div>
  )
}

/** Página de novo grupo ou de continuação de um rascunho. */
function CreateGroupPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  // `?rascunho=id` abre um rascunho do próprio organizador para continuar.
  const draftId = params.get('rascunho')
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const draft = db && user && draftId ? rascunhoGrupoDe(db, user, draftId) : null
  const submittedId = (location.state as { submetido?: string } | null)?.submetido
  const submittedGroup = db && submittedId ? (db.groups.find((item) => item.id === submittedId) ?? null) : null
  // O `t` do hook faz a página voltar a renderizar quando o idioma muda.
  const { t } = useLanguage()
  useDocumentTitle(t('criarGrupo.titulo'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="create-event__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="create-event__muted">{t('comum.aCarregar')}</p>
  if (draftId && !draft) return <NotFoundPage />

  // A `key` reinicia o formulário ao trocar de rascunho.
  return <GroupForm key={draft?.id ?? 'novo'} db={db} user={user} draft={draft} submittedGroup={submittedGroup} />
}

export default CreateGroupPage
