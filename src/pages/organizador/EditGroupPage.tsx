import { useId, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Radio from '../../components/ui/Radio'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoGrupo } from '../../data/resumos'
import { GROUP_TYPE_OPTIONS, iniciaisDoGrupo } from '../../data/formularioGrupo'
import {
  DESCRICAO_MAX,
  LOGO_ACCEPT,
  definicoesDoGrupo,
  erroDoLogo,
  gerarLogo,
  grupoGerido,
  guardarDefinicoes,
  validarDefinicoes,
} from '../../data/nucleo'
import type { CampoDefinicoes, DefinicoesForm } from '../../data/nucleo'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { MessageKey } from '../../i18n/translate'
import { organizerGroupPath } from '../../routeTable'
import type { AppData, Group, GroupAccess, User } from '../../types'
import NotFoundPage from '../NotFoundPage'
import './EditGroupPage.css'

/** Props das definições. */
type SettingsProps = {
  db: AppData
  user: User
  group: Group
}

/** Opções de acesso ao grupo com explicação (chaves de tradução, lidas no componente). */
const ACCESS_OPTIONS: { value: GroupAccess; title: MessageKey; description: MessageKey }[] = [
  { value: 'pedido', title: 'definicoes.pedidoTitulo', description: 'definicoes.pedidoTexto' },
  { value: 'livre', title: 'definicoes.livreTitulo', description: 'definicoes.livreTexto' },
]

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoDefinicoes) => `definicoes-${field}`

/** Definições do grupo: nome, descrição, contacto, logótipo e acesso. */
function GroupSettings({ db, user, group }: SettingsProps) {
  const toast = useToast()
  const { t } = useLanguage()
  // Categorias no idioma atual (o valor guardado continua a ser o código do tipo).
  const typeOptions = GROUP_TYPE_OPTIONS.map((item) => ({ value: item.value, label: t(`tipoGrupo.${item.value}`) }))
  const confirmation = useSavedSummary()
  const fileRef = useRef<HTMLInputElement>(null)
  const logoHintId = useId()
  const visibilityId = useId()
  const [form, setForm] = useState<DefinicoesForm>(() => definicoesDoGrupo(group))
  const [saved, setSaved] = useState<DefinicoesForm>(() => definicoesDoGrupo(group))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  const back = organizerGroupPath(group.id, 'gerir')
  const errors = validarDefinicoes(db, group, form)
  // A descrição mostra o erro logo (contador de carateres); os restantes só depois de tentar gravar.
  const shown = (field: CampoDefinicoes) => (tried || field === 'description' ? errors[field] : undefined)
  // Compara com o último estado gravado para saber se há alterações.
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const headquartersOptions = db.locations
    .filter((location) => ['edificios', 'salas', 'bibliotecas', 'servicos', 'estudo'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))

  const update = <K extends keyof DefinicoesForm>(key: K, value: DefinicoesForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const pickLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Limpa o input para poder escolher o mesmo ficheiro outra vez.
    event.target.value = ''
    if (!file) return
    // Valida o tipo e o tamanho antes de ler a imagem.
    const problem = erroDoLogo(file)
    if (problem) {
      setLogoError(problem)
      return
    }
    try {
      update('logo', await gerarLogo(file))
      setLogoError(null)
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : t('nucleo.erroLer'))
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setTried(true)
    const first = (Object.keys(errors) as CampoDefinicoes[]).find((field) => errors[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info(t('formEventoAdmin.corrigeGuardar'))
      return
    }
    // Nada mudou: não grava.
    if (!dirty) {
      toast.info(t('definicoes.semAlteracoes'))
      return
    }
    setBusy(true)
    try {
      const updated = await guardarDefinicoes(user.id, group.id, form)
      // O gravado passa a ser a nova referência para detetar alterações.
      const next = definicoesDoGrupo(updated)
      setForm(next)
      setSaved(next)
      setTried(false)
      confirmation.show({
        title: t('formEventoAdmin.alteracoesGuardadas'),
        description: updated.name,
        before: resumoGrupo(db, group),
        summary: resumoGrupo(db, updated),
        closeLabel: t('formEventoAdmin.continuarEditar'),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('definicoes.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  // Iniciais calculadas do nome escrito, para a pré-visualização.
  const initials = form.name.trim() ? iniciaisDoGrupo(form.name) : group.initials

  return (
    <div className="group-settings">
      <Link to={back} className="group-settings__back">
        {t('definicoes.voltar', { name: saved.name })}
      </Link>

      <header className="group-settings__header">
        <h1 className="group-settings__title">{t('definicoes.titulo')}</h1>
        <p className="group-settings__muted">
          {t('definicoes.subtitulo')}
        </p>
      </header>

      <form className="group-settings__form" noValidate onSubmit={submit}>
        <Card as="section" aria-labelledby="definicoes-identidade" className="group-settings__card">
          <h2 id="definicoes-identidade" className="group-settings__card-title">
            {t('definicoes.identidade')}
          </h2>

          <div className="group-settings__logo">
            {form.logo ? (
              <img className="group-settings__logo-image" src={form.logo} alt={t('definicoes.logotipoDe', { name: form.name })} />
            ) : (
              <span className="group-settings__logo-image" aria-hidden="true">
                {initials}
              </span>
            )}
            <div className="group-settings__logo-actions">
              <div className="group-settings__logo-buttons">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-describedby={logoHintId}
                  onClick={() => fileRef.current?.click()}
                >
                  {t('definicoes.alterarLogo')}
                </Button>
                {form.logo && (
                  <button type="button" className="group-settings__link" onClick={() => update('logo', null)}>
                    {t('definicoes.remover')}
                  </button>
                )}
              </div>
              <span id={logoHintId} className="group-settings__hint">
                {t('definicoes.logoDica')}
              </span>
              {logoError && (
                <span className="field__error" role="alert">
                  {logoError}
                </span>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={LOGO_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={pickLogo}
              />
            </div>
          </div>

          <div className="group-settings__row">
            <Input
              id={fieldId('name')}
              label={t('definicoes.nome')}
              required
              maxLength={60}
              value={form.name}
              error={shown('name')}
              onChange={(event) => update('name', event.target.value)}
            />
            <Select
              label={t('definicoes.categoria')}
              options={typeOptions}
              value={form.type}
              onChange={(event) => update('type', event.target.value as DefinicoesForm['type'])}
            />
          </div>

          <Textarea
            id={fieldId('description')}
            label={t('definicoes.descricao')}
            rows={3}
            value={form.description}
            error={shown('description')}
            hint={t('envio.caracteres', { count: form.description.length, max: DESCRICAO_MAX })}
            onChange={(event) => update('description', event.target.value)}
          />

          <div className="group-settings__row">
            <Input
              id={fieldId('contactEmail')}
              label={t('definicoes.email')}
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="nucleo@upb.pt"
              value={form.contactEmail}
              error={shown('contactEmail')}
              onChange={(event) => update('contactEmail', event.target.value)}
            />
            <Select
              label={t('definicoes.sede')}
              placeholder={t('definicoes.semSede')}
              options={headquartersOptions}
              value={form.headquartersId}
              onChange={(event) => update('headquartersId', event.target.value)}
            />
          </div>
        </Card>

        <Card as="section" aria-labelledby="definicoes-privacidade" className="group-settings__card">
          <h2 id="definicoes-privacidade" className="group-settings__card-title">
            {t('definicoes.privacidade')}
          </h2>

          <fieldset className="group-settings__options">
            <legend className="sr-only">{t('definicoes.admissao')}</legend>
            {ACCESS_OPTIONS.map((option) => (
              <Radio
                key={option.value}
                name="acesso"
                value={option.value}
                checked={form.access === option.value}
                className={['group-settings__option', form.access === option.value ? 'is-selected' : null]
                  .filter(Boolean)
                  .join(' ')}
                onChange={() => update('access', option.value)}
                label={
                  <span className="group-settings__option-text">
                    <span className="group-settings__option-title">{t(option.title)}</span>
                    <span className="group-settings__option-description">{t(option.description)}</span>
                  </span>
                }
              />
            ))}
          </fieldset>

          <div className="group-settings__visibility">
            <div className="group-settings__visibility-text">
              <span className="group-settings__option-title" id={`${visibilityId}-title`}>
                {t('definicoes.visibilidade')}
              </span>
              <span className="group-settings__option-description" id={`${visibilityId}-description`}>
                {t('definicoes.visibilidadeTexto')}
              </span>
            </div>
            <Toggle
              label={form.visibility === 'publico' ? t('definicoes.visivel') : t('definicoes.oculto')}
              checked={form.visibility === 'publico'}
              aria-labelledby={`${visibilityId}-title`}
              aria-describedby={`${visibilityId}-description`}
              onChange={(event) => update('visibility', event.target.checked ? 'publico' : 'convite')}
            />
          </div>
        </Card>

        <div className="group-settings__actions">
          <Link to={back} className="btn btn--secondary btn--md">
            {t('envio.cancelar')}
          </Link>
          <Button type="submit" disabled={busy}>
            {t('formEventoAdmin.guardarAlteracoes')}
          </Button>
        </div>
      </form>
    </div>
  )
}

/** Página de definições de um grupo gerido. */
function EditGroupPage() {
  const { groupId = '' } = useParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const group = db && user ? grupoGerido(db, user, groupId) : null
  const { t } = useLanguage()
  useDocumentTitle(group ? t('adminGrupos.editarTitulo', { name: group.name }) : t('definicoes.tituloPagina'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="group-settings__muted">{t('grupo.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="group-settings__muted">{t('comum.aCarregar')}</p>
  if (!group) return <NotFoundPage />

  return <GroupSettings key={group.id} db={db} user={user} group={group} />
}

export default EditGroupPage
