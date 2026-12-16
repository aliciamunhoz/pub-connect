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
import { useLanguage } from '../../context/useLanguage'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoGrupo } from '../../data/resumos'
import { GROUP_TYPE_OPTIONS } from '../../data/formularioGrupo'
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
  membrosAvisaveis,
  nomeDoResponsavel,
  responsaveisDisponiveis,
  validarGrupoAdmin,
} from '../../data/formularioGrupoAdmin'
import type { CampoGrupoAdmin, ErrosGrupoAdmin, GrupoAdminForm } from '../../data/formularioGrupoAdmin'
import { LOGO_ACCEPT, erroDoLogo, gerarLogo } from '../../data/nucleo'
import { numero } from '../../data/notificacoesAdmin'
import { interestLabel } from '../../i18n/labels'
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
  const { t, tc } = useLanguage()
  const manager = nomeDoResponsavel(db, form.managerId)
  // Versão curta do rótulo de privacidade, para a pré-visualização.
  const privacy = PRIVACIDADE_OPTIONS.find((item) => item.value === form.visibility)?.short ?? t('formGrupoAdmin.abertoCurto')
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
          {form.type ? t(`tipoGrupo.${form.type}`) : t('formGrupoAdmin.tipoPreview')}
        </Chip>
        <h3 className="opportunity-card__title">{form.name.trim() || t('formGrupoAdmin.nomePreview')}</h3>
        <p className="opportunity-card__meta">
          {[t('formGrupoAdmin.responsavelPreview', { name: manager || '—' }), tc(members, 'comum.membros.um', 'comum.membros.varios'), privacy].join(' · ')}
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
  const { t, tc } = useLanguage()
  const editing = !!group
  // Tipos de grupo no idioma atual (o valor guardado continua a ser o código do tipo).
  const typeOptions = GROUP_TYPE_OPTIONS.map((item) => ({ value: item.value, label: t(`tipoGrupo.${item.value}`) }))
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
  // Quem é mesmo avisado ao gravar (membros com conta), que pode ser menos do que o número de membros mostrado.
  const notifiable = group ? membrosAvisaveis(group, admin.id).length : 0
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
      setLogoError(err instanceof Error ? err.message : t('formGrupoAdmin.erroImagem'))
    }
  }

  const create = async (rascunho: boolean) => {
    setSubmitted(rascunho ? 'rascunho' : 'publicar')
    const required = rascunho ? CAMPOS_RASCUNHO_GRUPO_ADMIN : CAMPOS_GRUPO_ADMIN
    const message = rascunho
      ? t('formGrupoAdmin.rascunhoIncompleto')
      : t('formGrupoAdmin.corrigeCriar')
    if (fail(errors, required, message)) return
    setBusy(true)
    try {
      // Depois de criar, abre a lista filtrada pelo nome do grupo e mostra o resumo.
      const result = await criarGrupoAdmin(admin.id, form, rascunho)
      navigate(`/admin/grupos?q=${encodeURIComponent(result.group.name)}`)
      saved.show({
        title: rascunho ? t('formEventoAdmin.rascunhoGuardado') : t('formGrupoAdmin.criado'),
        description: rascunho
          ? t('formGrupoAdmin.ficaRascunhos')
          : result.notified > 0
            ? tc(result.notified, 'formGrupoAdmin.visivelAvisados.um', 'formGrupoAdmin.visivelAvisados.varios', { count: numero(result.notified) })
            : t('formGrupoAdmin.visivel'),
        summary: resumoGrupo(db, result.group),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formGrupoAdmin.erroGuardar'))
      setBusy(false)
    }
  }

  const requestSave = () => {
    setSubmitted('publicar')
    const required = draft ? CAMPOS_RASCUNHO_GRUPO_ADMIN : CAMPOS_GRUPO_ADMIN
    if (fail(errors, required, t('formEventoAdmin.corrigeGuardar'))) return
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
        title: t('formEventoAdmin.alteracoesGuardadas'),
        description:
          result.notified > 0
            ? `${result.group.name} · ${tc(result.notified, 'formGrupoAdmin.membrosAvisados.um', 'formGrupoAdmin.membrosAvisados.varios', { count: numero(result.notified) })}`
            : result.group.name,
        before: resumoGrupo(db, group),
        summary: resumoGrupo(db, result.group),
      })
    } catch (err) {
      setConfirming(false)
      toast.info(err instanceof Error ? err.message : t('formEventoAdmin.erroAlteracoes'))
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
      ? t('formGrupoAdmin.subVisiveis', { count: numero(members) })
      : t('formGrupoAdmin.subGuardadas')
    : t('formGrupoAdmin.subNovo')

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/grupos">{t('adminGrupos.titulo')}</Link>
          </li>
          {group && <li>{group.name}</li>}
          <li aria-current="page">{editing ? t('adminGrupos.editar') : t('adminGrupos.novoTitulo')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{editing ? t('adminGrupos.editarGrupo') : t('adminGrupos.novoTitulo')}</h1>
        <p className="user-form__subtitle">{subtitle}</p>
      </header>

      <div className="user-form__layout opportunity-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="grupo-admin-detalhes">
          <form className="user-form__card" noValidate onSubmit={submit}>
            <h2 id="grupo-admin-detalhes" className="user-form__card-title">
              {t('formGrupoAdmin.detalhes')}
            </h2>
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('type')}
                label={t('formGrupoAdmin.tipo')}
                required
                placeholder={t('formEventoAdmin.escolheTipo')}
                options={typeOptions}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as GroupType)}
                onBlur={blur('type')}
              />
              <Select
                id={fieldId('managerId')}
                label={t('formGrupoAdmin.responsavel')}
                required
                placeholder={t('formGrupoAdmin.escolheResponsavel')}
                options={managers}
                value={form.managerId}
                error={shown('managerId')}
                onChange={(event) => update('managerId', event.target.value)}
                onBlur={blur('managerId')}
              />
            </div>
            <Input
              id={fieldId('name')}
              label={t('formGrupoAdmin.nome')}
              required
              placeholder={t('formGrupoAdmin.nomePlaceholder')}
              value={form.name}
              error={shown('name')}
              onChange={(event) => update('name', event.target.value)}
              onBlur={blur('name')}
            />
            <Textarea
              id={fieldId('description')}
              label={t('formEventoAdmin.descricao')}
              required
              rows={4}
              placeholder={t('formGrupoAdmin.descricaoPlaceholder')}
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />
            <div className="user-form__row user-form__row--2">
              <Select
                label={t('formGrupoAdmin.curso')}
                options={courses}
                value={form.course}
                onChange={(event) => update('course', event.target.value)}
              />
              <Select
                label={t('formGrupoAdmin.privacidade')}
                required
                options={PRIVACIDADE_OPTIONS}
                value={form.visibility}
                onChange={(event) => update('visibility', event.target.value as GroupVisibility)}
              />
            </div>
            <div className="user-form__row user-form__row--2">
              <Input
                id={fieldId('memberLimit')}
                label={t('formGrupoAdmin.maxMembros')}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder={t('formGrupoAdmin.semLimite')}
                value={form.memberLimit}
                error={shown('memberLimit')}
                onChange={(event) => update('memberLimit', event.target.value)}
                onBlur={blur('memberLimit')}
              />
              <Input
                id={fieldId('contact')}
                label={t('formGrupoAdmin.contacto')}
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
                {t('formGrupoAdmin.imagem')}
              </span>
              {form.logo ? (
                <div className="admin-group__image">
                  <img src={form.logo} alt="" className="admin-group__image-preview" />
                  <button type="button" className="admin-event__link" onClick={() => update('logo', '')}>
                    {t('formGrupoAdmin.removerImagem')}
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
                  {t('formGrupoAdmin.arrastar')}
                </label>
              )}
              {logoError && (
                <p className="field__error" id="grupo-admin-imagem-erro" role="alert">
                  {logoError}
                </p>
              )}
            </div>

            <InterestsField
              legend={t('formGrupoAdmin.interesses')}
              options={interestOptions}
              value={form.interests}
              onChange={(value) => update('interests', value)}
            />

            <div className="admin-event__checks">
              <Checkbox
                label={t('formGrupoAdmin.aprovacao')}
                checked={form.requiresApproval}
                onChange={(event) => update('requiresApproval', event.target.checked)}
              />
              {editing
                ? group.status === 'ativo' &&
                  notifiable > 0 && (
                    <Checkbox
                      label={tc(notifiable, 'formGrupoAdmin.avisarMembros.um', 'formGrupoAdmin.avisarMembros.varios', {
                        count: numero(notifiable),
                      })}
                      checked={form.notify}
                      onChange={(event) => update('notify', event.target.checked)}
                    />
                  )
                : recommendation && (
                    <Checkbox
                      label={t('formEventoAdmin.notificarInteresse', { interest: interestLabel(recommendation.interest), count: numero(recommendation.count) })}
                      checked={form.notify}
                      onChange={(event) => update('notify', event.target.checked)}
                    />
                  )}
            </div>

            <div className="user-form__actions">
              {editing ? (
                <>
                  <Link to="/admin/grupos" className="btn btn--secondary btn--md">
                    {t('envio.cancelar')}
                  </Link>
                  <Button type="submit" disabled={busy}>
                    {t('formEventoAdmin.guardarAlteracoes')}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="submit" disabled={busy}>
                    {t('formGrupoAdmin.criar')}
                  </Button>
                  <Button variant="secondary" disabled={busy} onClick={() => create(true)}>
                    {t('formEventoAdmin.guardarRascunho')}
                  </Button>
                </>
              )}
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card opportunity-preview" aria-labelledby="grupo-admin-previsualizacao">
          <h2 id="grupo-admin-previsualizacao" className="user-form__card-title">
            {t('envio.preVisualizacao')}
          </h2>
          <GroupPreview db={db} form={form} members={members} />
        </Card>
      </div>

      {group && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          icon="!"
          title={t('formEventoAdmin.confirmarTitulo')}
          description={
            // Só fala do aviso quando os membros vão mesmo ser avisados.
            form.notify && group.status === 'ativo' && notifiable > 0
              ? tc(notifiable, 'formGrupoAdmin.confirmarAvisados.um', 'formGrupoAdmin.confirmarAvisados.varios', {
                  name: form.name.trim(),
                  count: numero(notifiable),
                })
              : t('formGrupoAdmin.confirmar', { name: form.name.trim() })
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

export default AdminGroupForm
