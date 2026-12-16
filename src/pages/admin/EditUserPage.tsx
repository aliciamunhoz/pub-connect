import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import DeactivateUserModal from '../../components/admin/DeactivateUserModal'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import {
  CourseFields,
  InterestsField,
  InternationalField,
  NameEmailFields,
  PermissionsField,
  RoleSelect,
} from '../../components/admin/UserFormFields'
import { userFieldId, useUserForm } from '../../components/admin/useUserForm'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Toggle from '../../components/ui/Toggle'
import { ROLE_LABEL_KEYS, USER_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import {
  editarUtilizador,
  formularioDoUtilizador,
  historicoDoUtilizador,
  interessesDisponiveis,
} from '../../data/formularioUtilizador'
import { aprovarPedido, pedidosAprovacao, recusarPedido } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import { alterarEstadoConta, cursoOuServico } from '../../data/utilizadores'
import { resumoUtilizador } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { getCurrentLanguage, t } from '../../i18n/translate'
import type { AppData, Language, User } from '../../types'
import { formatRelative, joinMeta, toTime } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import '../../components/admin/UserForm.css'

/** Meses abreviados por idioma, para "desde jan. 2025" / "since Jan 2025". */
const MONTHS: Record<Language, string[]> = {
  pt: ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
}

/** Texto "desde <mês> <ano>" a partir de uma data. */
function since(value: string | undefined) {
  if (!value) return null
  // Ex.: "desde set. 2026".
  const date = new Date(toTime(value))
  return t('editarUtilizador.desde', { month: MONTHS[getCurrentLanguage()][date.getMonth()], year: date.getFullYear() })
}

/** Props do formulário. */
type FormProps = { db: AppData; user: User; admin: User }

/** Edição de uma conta: dados, papel, permissões, estado e histórico de alterações. */
function EditUserForm({ db, user, admin }: FormProps) {
  const toast = useToast()
  const { t } = useLanguage()
  const saved = useSavedSummary()
  // Ao editar a própria conta há opções bloqueadas (papel, desativar).
  const self = user.id === admin.id
  const firstName = user.name.split(' ')[0]
  const { form, shown, update, blur, setRole, check } = useUserForm(db, () => formularioDoUtilizador(user), user.id)
  const [interestOptions] = useState(() => interessesDisponiveis(db, user.interests))
  const [notify, setNotify] = useState(true)
  const [busy, setBusy] = useState(false)
  const [refusing, setRefusing] = useState(false)
  const [deactivating, setDeactivating] = useState(false)

  // Pedido de permissão pendente deste utilizador (criação de grupo), para aprovar ou recusar aqui.
  const request = pedidosAprovacao(db).find(
    (item) => item.kind === 'permissao' && db.groups.find((group) => group.id === item.targetId)?.requestedBy === user.id,
  )
  const requestGroup = request ? db.groups.find((group) => group.id === request.targetId) : undefined
  const history = historicoDoUtilizador(db, user)
  // Âmbito: toda a plataforma ou um grupo ativo/pendente (mantém o atual, mesmo que esteja arquivado).
  const scopeOptions = [
    { value: '', label: t('editarUtilizador.todaPlataforma') },
    ...db.groups
      .filter((group) => group.status === 'ativo' || group.status === 'pendente' || group.id === form.scopeGroupId)
      .map((group) => ({ value: group.id, label: group.name })),
  ]

  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    setBusy(true)
    try {
      // Corre uma ação com estado de ocupado e toast; devolve se correu bem.
      await action()
      toast.success(success)
      return true
    } catch (err) {
      toast.info(err instanceof Error ? err.message : failure)
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!check()) {
      toast.info(t('novoUtilizador.corrige'))
      return
    }
    setBusy(true)
    try {
      // Só mostra o resumo quando há alterações; com `before`, o modal mostra só os campos alterados.
      const result = await editarUtilizador(admin.id, user.id, form, notify)
      if (result.changes.length === 0) toast.info(t('editarUtilizador.semAlteracoes'))
      else
        saved.show({
          title: t('editarUtilizador.guardadas'),
          description: notify && !self ? t('editarUtilizador.avisoEnviado', { name: result.user.name }) : result.user.name,
          before: resumoUtilizador(db, user),
          summary: resumoUtilizador(db, result.user),
        })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('editarUtilizador.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  const confirmRefuse = async (recusa: Recusa) => {
    if (!request) return
    const done = await run(
      () => recusarPedido(admin.id, request, recusa),
      t('editarUtilizador.pedidoRecusado'),
      t('editarUtilizador.erroRecusar'),
    )
    if (done) setRefusing(false)
  }

  const confirmDeactivate = async () => {
    const done = await run(
      () => alterarEstadoConta(admin.id, user.id, false),
      t('listaUtilizadores.desativada', { name: user.name }),
      t('editarUtilizador.erroDesativar'),
    )
    if (done) setDeactivating(false)
  }

  const toggleActive = (checked: boolean) => {
    // Reativar é imediato; desativar pede confirmação primeiro.
    if (checked) {
      run(
        () => alterarEstadoConta(admin.id, user.id, true),
        t('listaUtilizadores.reativada', { name: user.name }),
        t('editarUtilizador.erroReativar'),
      )
    } else {
      setDeactivating(true)
    }
  }

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/utilizadores">{t('listaUtilizadores.titulo')}</Link>
          </li>
          <li>
            <Link to={`/admin/utilizadores?q=${encodeURIComponent(user.email)}`}>{user.name}</Link>
          </li>
          <li aria-current="page">{t('listaUtilizadores.editar')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('editarUtilizador.titulo')}</h1>
        <p className="user-form__subtitle">{t('editarUtilizador.subtitulo')}</p>
      </header>

      <div className="user-form__layout">
        <form className="user-form__main" noValidate onSubmit={submit}>
          <Card as="section" className="user-form__card" aria-labelledby="editar-papel">
            <h2 id="editar-papel" className="user-form__card-title">
              {t('editarUtilizador.papelPermissoes')}
            </h2>
            <div className="user-form__person">
              <span className="user-form__avatar" aria-hidden="true">
                {user.initials}
              </span>
              <div className="user-form__person-text">
                <span className="user-form__person-name">{user.name}</span>
                <span className="user-form__muted">{joinMeta(user.email, cursoOuServico(user), since(user.createdAt))}</span>
              </div>
              <Badge tone={USER_STATUS[user.status].tone}>{USER_STATUS[user.status].label}</Badge>
            </div>

            <div className={`user-form__row ${form.role === 'estudante' ? 'user-form__row--2' : 'user-form__row--3'}`}>
              <RoleSelect
                value={form.role}
                disabled={self}
                hint={self ? t('editarUtilizador.naoProprioPapel') : undefined}
                onChange={setRole}
              />
              {form.role !== 'estudante' && (
                <>
                  <Select
                    label={t('editarUtilizador.ambito')}
                    options={scopeOptions}
                    value={form.scopeGroupId}
                    onChange={(event) => update('scopeGroupId', event.target.value)}
                  />
                  <Input
                    id={userFieldId('validUntil')}
                    label={t('editarUtilizador.validoAte')}
                    type="date"
                    hint={t('editarUtilizador.semLimite')}
                    value={form.validUntil}
                    error={shown('validUntil')}
                    onChange={(event) => update('validUntil', event.target.value)}
                    onBlur={blur('validUntil')}
                  />
                </>
              )}
            </div>

            {form.role === 'organizador' && (
              <p className="user-form__muted">
                {t('editarUtilizador.permissoesDoPapel', { role: t(ROLE_LABEL_KEYS[form.role]) })}
              </p>
            )}
            <PermissionsField role={form.role} value={form.permissions} onChange={(value) => update('permissions', value)} />
          </Card>

          <Card as="section" className="user-form__card" aria-labelledby="editar-dados">
            <h2 id="editar-dados" className="user-form__card-title">
              {t('novoUtilizador.dadosConta')}
            </h2>
            <NameEmailFields form={form} shown={shown} update={update} blur={blur} />
            <div className="user-form__row user-form__row--2">
              <CourseFields form={form} shown={shown} update={update} blur={blur} />
            </div>
            <InternationalField form={form} update={update} />
            <InterestsField options={interestOptions} value={form.interests} onChange={(value) => update('interests', value)} />
          </Card>

          <div className="user-form__actions">
            <Link to="/admin/utilizadores" className="btn btn--secondary btn--md">
              {t('novoUtilizador.cancelar')}
            </Link>
            <Button type="submit" disabled={busy}>
              {t('formOportunidade.guardarAlteracoes')}
            </Button>
          </div>
        </form>

        <div className="user-form__aside">
          {request && requestGroup && (
            <Card as="section" className="user-form__card" aria-labelledby="editar-pedido">
              <h2 id="editar-pedido" className="user-form__card-title">
                {t('editarUtilizador.pedidoPermissao')}
              </h2>
              <p className="user-form__muted">
                {t('editarUtilizador.pedidoTexto', { name: firstName, group: requestGroup.name })}
              </p>
              {request.submittedAt && (
                <p className="user-form__muted">
                  {t('editarUtilizador.pedidoFeito', { when: formatRelative(request.submittedAt) })}
                </p>
              )}
              <div className="user-form__request-actions">
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => setRefusing(true)}>
                  {t('editarUtilizador.recusar')}
                </Button>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => aprovarPedido(admin.id, request),
                      t('editarUtilizador.aprovado', { name: user.name }),
                      t('editarUtilizador.erroAprovar'),
                    )
                  }
                >
                  {t('editarUtilizador.aprovar')}
                </Button>
              </div>
            </Card>
          )}

          <Card as="section" className="user-form__card" aria-labelledby="editar-conta">
            <h2 id="editar-conta" className="user-form__card-title">
              {t('editarUtilizador.conta')}
            </h2>
            <Toggle
              label={t('novoUtilizador.contaAtiva')}
              checked={user.status !== 'inativo'}
              disabled={self || busy}
              onChange={(event) => toggleActive(event.target.checked)}
            />
            <Toggle
              label={t('editarUtilizador.avisar', { name: firstName })}
              checked={notify && !self}
              disabled={self}
              onChange={(event) => setNotify(event.target.checked)}
            />
            {self && <p className="user-form__muted">{t('editarUtilizador.naoPropriaConta')}</p>}
          </Card>

          <Card as="section" className="user-form__card" aria-labelledby="editar-historico">
            <h2 id="editar-historico" className="user-form__card-title">
              {t('editarUtilizador.historico')}
            </h2>
            {history.length === 0 ? (
              <p className="user-form__muted">{t('editarUtilizador.semHistorico')}</p>
            ) : (
              <ul className="user-form__history">
                {history.slice(0, 6).map((entry) => (
                  <li key={entry.id}>
                    <span className="user-form__history-title">{entry.title}</span>
                    <span className="user-form__muted">{joinMeta(entry.by, formatRelative(entry.at))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <RefuseRequestModal
        target={refusing && request ? request.title : null}
        variant={request?.kind === 'permissao' ? 'permissao' : 'pedido'}
        busy={busy}
        onClose={() => setRefusing(false)}
        onConfirm={confirmRefuse}
      />
      <DeactivateUserModal
        user={deactivating ? user : null}
        busy={busy}
        onClose={() => setDeactivating(false)}
        onConfirm={confirmDeactivate}
      />
    </div>
  )
}

/** Página de edição de um utilizador. */
function EditUserPage() {
  const { userId = '' } = useParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const { t } = useLanguage()
  const user = db?.users.find((item) => item.id === userId) ?? null
  useDocumentTitle(user ? t('editarUtilizador.tituloDe', { name: user.name }) : t('editarUtilizador.titulo'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('editarUtilizador.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="user-form__muted">{t('comum.aCarregar')}</p>
  if (!user) return <NotFoundPage />

  // A `key` reinicia o formulário se o utilizador ou o papel mudarem noutro separador.
  return <EditUserForm key={`${user.id}:${user.role}`} db={db} user={user} admin={sessionUser} />
}

export default EditUserPage
