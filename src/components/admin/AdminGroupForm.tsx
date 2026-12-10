import { useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import { Users } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Checkbox from '../ui/Checkbox'
import Chip from '../ui/Chip'
import Input from '../ui/Input'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import { InterestsField } from './UserFormFields'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoGrupo } from '../../data/resumos'
import { GROUP_TYPE_LABELS, GROUP_TYPE_OPTIONS } from '../../data/formularioGrupo'
import {
  CAMPOS_GRUPO_ADMIN,
  CAMPOS_RASCUNHO_GRUPO_ADMIN,
  PRIVACIDADE_OPTIONS,
  criarGrupoAdmin,
  cursosDosGrupos,
  editarGrupoAdmin,
  formularioDoGrupoAdmin,
  formularioGrupoAdminVazio,
  interessadosNoGrupo,
  interessesDosGrupos,
  nomeDoResponsavel,
  responsaveisDisponiveis,
  validarGrupoAdmin,
} from '../../data/formularioGrupoAdmin'
import type { CampoGrupoAdmin, ErrosGrupoAdmin, GrupoAdminForm } from '../../data/formularioGrupoAdmin'
import { LOGO_ACCEPT, erroDoLogo, gerarLogo, membrosLabel } from '../../data/nucleo'
import { numero } from '../../data/notificacoesAdmin'
import type { AppData, Group, GroupType, GroupVisibility, User } from '../../types'
import '../../pages/estudante/OpportunitiesPage.css'
import '../../pages/admin/CreateOpportunityPage.css'
import './UserForm.css'
import './AdminEventForm.css'

/** Sem `group` o formulário cria um grupo; com `group` edita-o. */
export type AdminGroupFormProps = {
  db: AppData
  admin: User
  group?: Group
}

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoGrupoAdmin) => `grupo-admin-${field}`

/** Pré-visualização do cartão do grupo, atualizada enquanto se escreve. */
function GroupPreview({ db, form, members }: { db: AppData; form: GrupoAdminForm; members: number }) {
  const manager = nomeDoResponsavel(db, form.managerId)
  // Versão curta do rótulo de privacidade, para a pré-visualização.
  const privacy = PRIVACIDADE_OPTIONS.find((item) => item.value === form.visibility)?.short ?? 'Aberto'
  return (
    <Card as="article" className="opportunity-card opportunity-preview__card">
      {form.logo ? (
        <img className="opportunity-card__icon admin-group__logo" src={form.logo} alt="" />
      ) : (
        <span className="opportunity-card__icon" aria-hidden="true">
          <Users size={24} strokeWidth={2} />
        </span>
      )}
      <div className="opportunity-card__body">
        <Chip tone="accent" className="opportunity-card__type">
          {form.type ? GROUP_TYPE_LABELS[form.type] : 'Tipo'}
        </Chip>
        <h3 className="opportunity-card__title">{form.name.trim() || 'Nome do grupo'}</h3>
        <p className="opportunity-card__meta">
          {[`Responsável: ${manager || '—'}`, membrosLabel(members), privacy].join(' · ')}
        </p>
      </div>
    </Card>
  )
}

/** Formulário de criação/edição de grupo do administrador. No fim abre o resumo do que foi gravado. */
function AdminGroupForm({ db, admin, group }: AdminGroupFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const saved = useSavedSummary()
  const editing = !!group
  const [form, setForm] = useState<GrupoAdminForm>(() => (group ? formularioDoGrupoAdmin(group) : formularioGrupoAdminVazio()))
  const [touched, setTouched] = useState<Partial<Record<CampoGrupoAdmin, boolean>>>({})
  const [submitted, setSubmitted] = useState<'publicar' | 'rascunho' | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [dropping, setDropping] = useState(false)
  // Listas calculadas uma vez ao abrir, para não mudarem enquanto se preenche o formulário.
  const [managers] = useState(() => responsaveisDisponiveis(db))
  const [courses] = useState(() => cursosDosGrupos(db))
  const [interestOptions] = useState(() => interessesDosGrupos(db))

  const errors = validarGrupoAdmin(db, form, group)
  // Campos cujos erros aparecem depois de tentar gravar: todos ao publicar, só os mínimos num rascunho.
  const visible = submitted === 'publicar' ? CAMPOS_GRUPO_ADMIN : submitted === 'rascunho' ? CAMPOS_RASCUNHO_GRUPO_ADMIN : []
  const shown = (field: CampoGrupoAdmin) => (touched[field] || visible.includes(field) ? errors[field] : undefined)
  const members = group?.membersCount ?? 0
  // Quantos estudantes têm interesses que coincidem com o grupo.
  const recommendation = interessadosNoGrupo(db, form)
  const draft = group?.status === 'rascunho'

  const update = <K extends keyof GrupoAdminForm>(key: K, value: GrupoAdminForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    // Escolhas em listas contam logo como tocadas (não têm `blur` útil).
    if (key === 'type' || key === 'managerId') setTouched((current) => ({ ...current, [key]: true }))
  }

  const blur = (field: CampoGrupoAdmin) => () => setTouched((current) => ({ ...current, [field]: true }))

  const fail = (current: ErrosGrupoAdmin, required: CampoGrupoAdmin[], message: string) => {
    // Devolve `true` se houver erros, depois de focar o primeiro e mostrar a mensagem.
    const first = required.find((field) => current[field])
    if (!first) return false
    document.getElementById(fieldId(first))?.focus()
    toast.info(message)
    return true
  }

  const loadLogo = async (file: File | undefined) => {
    if (!file) return
    // Valida o tipo e o tamanho antes de ler a imagem.
    const problem = erroDoLogo(file)
    if (problem) {
      setLogoError(problem)
      return
    }
    setLogoError(null)
    try {
      update('logo', await gerarLogo(file))
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Erro: não foi possível ler a imagem.')
    }
  }

  const create = async (rascunho: boolean) => {
    setSubmitted(rascunho ? 'rascunho' : 'publicar')
    const required = rascunho ? CAMPOS_RASCUNHO_GRUPO_ADMIN : CAMPOS_GRUPO_ADMIN
    const message = rascunho
      ? 'Para guardar o rascunho indica o tipo, o responsável e o nome.'
      : 'Corrige os campos assinalados antes de criar o grupo.'
    if (fail(errors, required, message)) return
    setBusy(true)
    try {
      // Depois de criar, abre a lista filtrada pelo nome do grupo e mostra o resumo.
      const result = await criarGrupoAdmin(admin.id, form, rascunho)
      navigate(`/admin/grupos?q=${encodeURIComponent(result.group.name)}`)
      saved.show({
        title: rascunho ? 'Rascunho guardado' : 'Grupo criado',
        description: rascunho
          ? 'Fica nos rascunhos até o publicares.'
          : result.notified > 0
            ? `Já está visível em Grupos e Comunidades. ${result.notified === 1 ? '1 estudante foi avisado.' : `${numero(result.notified)} estudantes foram avisados.`}`
            : 'Já está visível em Grupos e Comunidades.',
        summary: resumoGrupo(db, result.group),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar o grupo.')
      setBusy(false)
    }
  }

  const requestSave = () => {
    setSubmitted('publicar')
    const required = draft ? CAMPOS_RASCUNHO_GRUPO_ADMIN : CAMPOS_GRUPO_ADMIN
    if (fail(errors, required, 'Corrige os campos assinalados antes de guardar.')) return
    // Na edição, pede confirmação antes de gravar (os membros podem ser avisados).
    setConfirming(true)
  }

  const save = async () => {
    if (!group) return
    setBusy(true)
    try {
      const result = await editarGrupoAdmin(admin.id, group.id, form)
      navigate(`/admin/grupos?q=${encodeURIComponent(result.group.name)}`)
      saved.show({
        title: 'Alterações guardadas',
        description:
          result.notified > 0
            ? `${result.group.name} · ${result.notified === 1 ? '1 membro avisado' : `${numero(result.notified)} membros avisados`}`
            : result.group.name,
        before: resumoGrupo(db, group),
        summary: resumoGrupo(db, result.group),
      })
    } catch (err) {
      setConfirming(false)
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar as alterações.')
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Enter no formulário: edita com confirmação ou publica um grupo novo.
    if (editing) requestSave()
    else create(false)
  }

  const drop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDropping(false)
    loadLogo(event.dataTransfer.files[0])
  }

  const subtitle = group
    ? group.status === 'ativo'
      ? `As alterações ficam visíveis para os ${numero(members)} membros do grupo`
      : 'As alterações ficam guardadas no grupo'
    : 'Grupos de estudo, núcleos, associações e clubes temáticos'

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/grupos">Grupos e Comunidades</Link>
          </li>
          {group && <li>{group.name}</li>}
          <li aria-current="page">{editing ? 'Editar' : 'Novo grupo'}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{editing ? 'Editar grupo' : 'Novo grupo'}</h1>
        <p className="user-form__subtitle">{subtitle}</p>
      </header>

      <div className="user-form__layout opportunity-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="grupo-admin-detalhes">
          <form className="user-form__card" noValidate onSubmit={submit}>
            <h2 id="grupo-admin-detalhes" className="user-form__card-title">
              Detalhes do grupo
            </h2>
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('type')}
                label="Tipo de grupo"
                required
                placeholder="Escolhe o tipo"
                options={GROUP_TYPE_OPTIONS}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as GroupType)}
                onBlur={blur('type')}
              />
              <Select
                id={fieldId('managerId')}
                label="Responsável"
                required
                placeholder="Escolhe o responsável"
                options={managers}
                value={form.managerId}
                error={shown('managerId')}
                onChange={(event) => update('managerId', event.target.value)}
                onBlur={blur('managerId')}
              />
            </div>
            <Input
              id={fieldId('name')}
              label="Nome do grupo"
              required
              placeholder="Ex.: Clube de Xadrez UPB"
              value={form.name}
              error={shown('name')}
              onChange={(event) => update('name', event.target.value)}
              onBlur={blur('name')}
            />
            <Textarea
              id={fieldId('description')}
              label="Descrição"
              required
              rows={4}
              placeholder="Descreve o grupo, as atividades e quem pode participar…"
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />
            <div className="user-form__row user-form__row--2">
              <Select
                label="Curso / área associada"
                options={courses}
                value={form.course}
                onChange={(event) => update('course', event.target.value)}
              />
              <Select
                label="Privacidade"
                required
                options={PRIVACIDADE_OPTIONS}
                value={form.visibility}
                onChange={(event) => update('visibility', event.target.value as GroupVisibility)}
              />
            </div>
            <div className="user-form__row user-form__row--2">
              <Input
                id={fieldId('memberLimit')}
                label="Máximo de membros"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder="Sem limite"
                value={form.memberLimit}
                error={shown('memberLimit')}
                onChange={(event) => update('memberLimit', event.target.value)}
                onBlur={blur('memberLimit')}
              />
              <Input
                id={fieldId('contact')}
                label="Contacto do grupo"
                type="email"
                placeholder="nome@upb.pt"
                value={form.contact}
                error={shown('contact')}
                onChange={(event) => update('contact', event.target.value)}
                onBlur={blur('contact')}
              />
            </div>

            <div className="admin-event__cover-field">
              <span className="field__label" id="grupo-admin-imagem">
                Imagem do grupo
              </span>
              {form.logo ? (
                <div className="admin-group__image">
                  <img src={form.logo} alt="" className="admin-group__image-preview" />
                  <button type="button" className="admin-event__link" onClick={() => update('logo', '')}>
                    Remover imagem
                  </button>
                </div>
              ) : (
                <label
                  className={['admin-event__dropzone', dropping ? 'is-dragging' : null].filter(Boolean).join(' ')}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setDropping(true)
                  }}
                  onDragLeave={() => setDropping(false)}
                  onDrop={drop}
                >
                  <input
                    type="file"
                    className="sr-only"
                    accept={LOGO_ACCEPT}
                    aria-labelledby="grupo-admin-imagem"
                    aria-describedby={logoError ? 'grupo-admin-imagem-erro' : undefined}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                      loadLogo(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                  Arrastar imagem ou clicar para carregar · JPG/PNG até 2 MB
                </label>
              )}
              {logoError && (
                <p className="field__error" id="grupo-admin-imagem-erro" role="alert">
                  {logoError}
                </p>
              )}
            </div>

            <InterestsField
              legend="Interesses (usados nas recomendações)"
              options={interestOptions}
              value={form.interests}
              onChange={(value) => update('interests', value)}
            />

            <div className="admin-event__checks">
              <Checkbox
                label="Pedidos de adesão aprovados pelo responsável"
                checked={form.requiresApproval}
                onChange={(event) => update('requiresApproval', event.target.checked)}
              />
              {editing
                ? group.status === 'ativo' &&
                  members > 0 && (
                    <Checkbox
                      label={`Avisar os ${numero(members)} membros das alterações`}
                      checked={form.notify}
                      onChange={(event) => update('notify', event.target.checked)}
                    />
                  )
                : recommendation && (
                    <Checkbox
                      label={`Notificar utilizadores com interesse em “${recommendation.interest}” (${numero(recommendation.count)})`}
                      checked={form.notify}
                      onChange={(event) => update('notify', event.target.checked)}
                    />
                  )}
            </div>

            <div className="user-form__actions">
              {editing ? (
                <>
                  <Link to="/admin/grupos" className="btn btn--secondary btn--md">
                    Cancelar
                  </Link>
                  <Button type="submit" disabled={busy}>
                    Guardar alterações
                  </Button>
                </>
              ) : (
                <>
                  <Button type="submit" disabled={busy}>
                    Criar grupo
                  </Button>
                  <Button variant="secondary" disabled={busy} onClick={() => create(true)}>
                    Guardar rascunho
                  </Button>
                </>
              )}
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card opportunity-preview" aria-labelledby="grupo-admin-previsualizacao">
          <h2 id="grupo-admin-previsualizacao" className="user-form__card-title">
            Pré-visualização
          </h2>
          <GroupPreview db={db} form={form} members={members} />
        </Card>
      </div>

      {group && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          icon="!"
          title="Guardar alterações?"
          description={`As alterações ao grupo “${form.name.trim()}” vão ficar visíveis em Grupos e Comunidades.${
            form.notify && group.status === 'ativo' && members > 0 ? ` Os ${numero(members)} membros serão avisados.` : ''
          }`}
          actions={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Continuar a editar
              </Button>
              <Button disabled={busy} onClick={save}>
                {busy ? 'A guardar…' : 'Guardar alterações'}
              </Button>
            </>
          }
        />
      )}
    </div>
  )
}

export default AdminGroupForm
