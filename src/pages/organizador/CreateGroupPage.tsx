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
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import {
  CAMPOS_GRUPO,
  CAMPOS_RASCUNHO_GRUPO,
  FREQUENCY_OPTIONS,
  GROUP_TYPE_LABELS,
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
  if (limit.trim() && Number.isInteger(max) && max > 0) return `${count} de ${max} membros`
  return count === 1 ? '1 membro' : `${count} membros`
}

/** Pré-visualização do cartão do grupo. */
function GroupPreview({ db, form }: { db: AppData; form: GrupoForm }) {
  const name = form.name.trim()
  const location = db.locations.find((item) => item.id === form.locationId)
  const schedule = joinMeta(horarioLabel(form), location?.name ?? null, form.online ? 'Online' : null)

  return (
    <div className="create-group__preview card group-card" aria-hidden="true">
      <div className="group-card__head">
        <span className="group-card__avatar">{name ? iniciaisDoGrupo(name) : '—'}</span>
        <Chip tone="accent">{form.type ? GROUP_TYPE_LABELS[form.type] : 'Tipo'}</Chip>
      </div>
      <p className="group-card__title">{name || 'Nome do grupo'}</p>
      <p className="group-card__description">{schedule || 'Dia, hora e local'}</p>
      <div className="group-card__footer">
        <span className="group-card__members">{membersPreview(form.invitedIds.length, form.memberLimit)}</span>
        <span className="btn btn--primary btn--sm">Aderir</span>
      </div>
    </div>
  )
}

/** Formulário de novo grupo: dados, horário, sala, convites e regras de adesão. */
function GroupForm({ db, user, draft, submittedGroup }: GroupFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirmation = useSavedSummary()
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
      ? `Sala disponível às ${schedule.charAt(0).toLowerCase()}${schedule.slice(1)}`
      : 'Locais do mapa do campus'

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
          ? 'Corrige os campos assinalados antes de submeter.'
          : 'Para guardar o rascunho indica pelo menos o nome e o tipo.',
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
          title: 'Rascunho guardado',
          description: 'Fica nos rascunhos até o submeteres para aprovação.',
          before: draft ? resumoGrupo(db, draft) : undefined,
          summary: resumoGrupo(db, saved),
          closeLabel: 'Continuar a editar',
        })
        // Um rascunho novo passa a ter URL próprio, para continuar mais tarde.
        if (!draft) navigate(`/organizador/grupos/novo?rascunho=${encodeURIComponent(saved.id)}`, { replace: true })
      } else {
        // Ao submeter, a página mostra a confirmação (id no estado da navegação).
        navigate('/organizador/grupos/novo', { replace: true, state: { submetido: saved.id } })
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar o grupo.')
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
      <nav className="create-event__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to={GROUPS_PATH}>Grupos e Comunidades</Link>
          </li>
          <li aria-current="page">Criar grupo de estudo</li>
        </ol>
      </nav>

      <header className="create-event__header">
        <h1 className="create-event__title">Criar grupo de estudo</h1>
        <p className="create-event__muted">
          Os campos com * são obrigatórios · o grupo fica visível depois de aprovado pela administração
        </p>
      </header>

      <div className="create-event__layout">
        <form className="create-group__form" noValidate onSubmit={submit}>
          <Card as="section" aria-labelledby="criar-grupo-info" className="create-event__form">
            <h2 id="criar-grupo-info" className="create-event__card-title">
              Informação do grupo
            </h2>

            <Input
              id={fieldId('name')}
              label="Nome do grupo"
              required
              maxLength={NAME_MAX}
              placeholder="Ex.: Grupo de Estudo de Bases de Dados"
              value={form.name}
              error={shown('name')}
              hint={`${form.name.length}/${NAME_MAX} caracteres`}
              onChange={(event) => update('name', event.target.value)}
              onBlur={blur('name')}
            />

            <div className="create-event__row create-event__row--2">
              <Select
                id={fieldId('type')}
                label="Tipo"
                required
                placeholder="Selecionar tipo"
                options={GROUP_TYPE_OPTIONS}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as GrupoForm['type'])}
                onBlur={blur('type')}
              />
              <Input
                id={fieldId('topic')}
                label="Unidade curricular / tema"
                required
                placeholder="Ex.: Bases de Dados"
                value={form.topic}
                error={shown('topic')}
                onChange={(event) => update('topic', event.target.value)}
                onBlur={blur('topic')}
              />
            </div>

            <div className="create-event__row create-event__row--2">
              <Select
                label="Curso"
                placeholder="Todos os cursos"
                options={courseOptions}
                value={form.course}
                onChange={(event) => update('course', event.target.value)}
              />
              <Select
                label="Ano"
                placeholder="Todos os anos"
                options={YEAR_OPTIONS}
                value={form.year}
                onChange={(event) => update('year', event.target.value)}
              />
            </div>

            <Textarea
              id={fieldId('description')}
              label="Descrição"
              required
              rows={3}
              placeholder="Explica o objetivo do grupo e o que vão estudar…"
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />

            <div className="create-group__field">
              <span className="field__label" id={`${tagInputId}-label`}>
                Etiquetas
              </span>
              <ul className="create-group__chips" aria-labelledby={`${tagInputId}-label`}>
                {form.tags.map((tag) => (
                  <li key={tag} className="create-group__chip">
                    {tag}
                    <button
                      type="button"
                      className="create-group__chip-remove"
                      aria-label={`Remover etiqueta ${tag}`}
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
                      aria-label="Nova etiqueta"
                      placeholder="Nova etiqueta"
                      maxLength={30}
                      autoFocus
                      value={tagDraft}
                      onChange={(event) => setTagDraft(event.target.value)}
                      onKeyDown={tagKeyDown}
                      onBlur={addTag}
                    />
                  ) : (
                    <button type="button" className="create-group__chip-add" onClick={() => setAddingTag(true)}>
                      + Adicionar
                    </button>
                  )}
                </li>
              </ul>
            </div>
          </Card>

          <Card as="section" aria-labelledby="criar-grupo-encontros" className="create-event__form">
            <h2 id="criar-grupo-encontros" className="create-event__card-title">
              Encontros
            </h2>

            <div className="create-event__row create-event__row--3">
              <Select
                id={fieldId('frequency')}
                label="Frequência"
                required
                placeholder="Selecionar"
                options={FREQUENCY_OPTIONS}
                value={form.frequency}
                error={shown('frequency')}
                onChange={(event) => update('frequency', event.target.value as GrupoForm['frequency'])}
                onBlur={blur('frequency')}
              />
              <Select
                id={fieldId('weekday')}
                label="Dia"
                required
                placeholder="Selecionar dia"
                options={WEEKDAY_OPTIONS}
                value={form.weekday}
                error={shown('weekday')}
                onChange={(event) => update('weekday', event.target.value)}
                onBlur={blur('weekday')}
              />
              <Input
                id={fieldId('time')}
                label="Hora"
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
              label="Local"
              required
              placeholder="Selecionar local"
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              hint={locationHint}
              onChange={(event) => update('locationId', event.target.value)}
              onBlur={blur('locationId')}
            />

            <Toggle
              label="Sessões também online"
              checked={form.online}
              onChange={(event) => update('online', event.target.checked)}
            />

            {form.online && (
              <Input
                id={fieldId('onlineUrl')}
                label="Link da reunião online"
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
              Membros e privacidade
            </h2>

            <div className="create-event__row create-event__row--2">
              <Input
                id={fieldId('memberLimit')}
                label="Limite de membros"
                type="number"
                inputMode="numeric"
                min={2}
                step={1}
                placeholder="Sem limite"
                value={form.memberLimit}
                error={shown('memberLimit')}
                onChange={(event) => update('memberLimit', event.target.value)}
                onBlur={blur('memberLimit')}
              />
              <div className="create-group__field">
                <span className="field__label" id={visibilityLabelId}>
                  Visibilidade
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
              label="Novos membros precisam da minha aprovação"
              checked={form.requiresApproval}
              onChange={(event) => update('requiresApproval', event.target.checked)}
            />

            <div className="create-group__field">
              <Input
                id={searchId}
                label="Convidar membros"
                type="search"
                autoComplete="off"
                placeholder="Pesquisar estudantes por nome ou email…"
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
                <ul className="create-group__results" aria-label="Estudantes encontrados">
                  {results.length === 0 ? (
                    <li className="create-group__empty">Nenhum estudante encontrado.</li>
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
                <ul className="create-group__chips" aria-label="Estudantes convidados">
                  {invited.map((student) => (
                    <li key={student.id} className="create-group__chip">
                      {student.name}
                      <button
                        type="button"
                        className="create-group__chip-remove"
                        aria-label={`Remover convite a ${student.name}`}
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
                label="Li e aceito as regras de utilização dos grupos da UPB"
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
              Cancelar
            </Link>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => save('rascunho')}>
              Guardar rascunho
            </Button>
            <Button type="submit" disabled={busy}>
              Submeter para aprovação
            </Button>
          </div>
        </form>

        <div className="create-event__aside">
          <Card as="section" aria-labelledby="criar-grupo-preview">
            <h2 id="criar-grupo-preview" className="create-event__card-title">
              Pré-visualização
            </h2>
            <GroupPreview db={db} form={form} />
          </Card>

          <Card as="section" aria-labelledby="criar-grupo-checklist">
            <h2 id="criar-grupo-checklist" className="create-event__card-title">
              Checklist
            </h2>
            <ul className="create-event__checklist">
              {checklist.map((item) => (
                <li key={item.id} className={item.done ? 'is-done' : undefined}>
                  <span className="create-event__check" aria-hidden="true" />
                  {item.label}
                  <span className="sr-only">{item.done ? ' — concluído' : ' — por completar'}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card as="section" aria-labelledby="criar-grupo-como">
            <h2 id="criar-grupo-como" className="create-event__card-title">
              Como funciona
            </h2>
            <ol className="create-group__steps">
              <li>Submetes o grupo</li>
              <li>A administração valida (até 48 h)</li>
              <li>Recebes uma notificação e o grupo fica visível em Grupos e Comunidades</li>
            </ol>
          </Card>
        </div>
      </div>

      <Modal
        open={!!submittedGroup}
        onClose={() => navigate(GROUPS_PATH)}
        icon="OK"
        title="Grupo submetido!"
        description={
          submittedGroup &&
          `O ${submittedGroup.name} foi enviado para aprovação da administração. Vais receber uma notificação quando estiver visível em Grupos e Comunidades.`
        }
        actions={
          <>
            <Link to={`${GROUPS_PATH}?separador=meus`} className="btn btn--secondary btn--md">
              Ver os meus grupos
            </Link>
            <Link to={GROUPS_PATH} className="btn btn--primary btn--md">
              Voltar a Grupos e Comunidades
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
  useDocumentTitle('Criar grupo de estudo')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="create-event__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="create-event__muted">A carregar…</p>
  if (draftId && !draft) return <NotFoundPage />

  // A `key` reinicia o formulário ao trocar de rascunho.
  return <GroupForm key={draft?.id ?? 'novo'} db={db} user={user} draft={draft} submittedGroup={submittedGroup} />
}

export default CreateGroupPage
