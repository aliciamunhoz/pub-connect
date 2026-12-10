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
import { ROLE_LABELS, USER_STATUS } from '../../components/ui/status'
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
import type { AppData, User } from '../../types'
import { formatRelative, joinMeta, toTime } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import '../../components/admin/UserForm.css'

/** Meses abreviados para "desde jan. 2025". */
const MONTHS = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.']

/** Texto "desde <mês> <ano>" a partir de uma data. */
function since(value: string | undefined) {
  if (!value) return null
  // Ex.: "desde set. 2026".
  const date = new Date(toTime(value))
  return `desde ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

/** Props do formulário. */
type FormProps = { db: AppData; user: User; admin: User }

/** Edição de uma conta: dados, papel, permissões, estado e histórico de alterações. */
function EditUserForm({ db, user, admin }: FormProps) {
  const toast = useToast()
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
    { value: '', label: 'Toda a plataforma' },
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
      toast.info('Corrige os campos assinalados antes de guardar.')
      return
    }
    setBusy(true)
    try {
      // Só mostra o resumo quando há alterações; com `before`, o modal mostra só os campos alterados.
      const result = await editarUtilizador(admin.id, user.id, form, notify)
      if (result.changes.length === 0) toast.info('Não há alterações para guardar.')
      else
        saved.show({
          title: 'Alterações guardadas',
          description: notify && !self ? `${result.user.name} · aviso enviado` : result.user.name,
          before: resumoUtilizador(db, user),
          summary: resumoUtilizador(db, result.user),
        })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar as alterações.')
    } finally {
      setBusy(false)
    }
  }

  const confirmRefuse = async (recusa: Recusa) => {
    if (!request) return
    const done = await run(() => recusarPedido(admin.id, request, recusa), 'Pedido de permissão recusado', 'Não foi possível recusar o pedido.')
    if (done) setRefusing(false)
  }

  const confirmDeactivate = async () => {
    const done = await run(
      () => alterarEstadoConta(admin.id, user.id, false),
      `Conta de ${user.name} desativada`,
      'Não foi possível desativar a conta.',
    )
    if (done) setDeactivating(false)
  }

  const toggleActive = (checked: boolean) => {
    // Reativar é imediato; desativar pede confirmação primeiro.
    if (checked) {
      run(() => alterarEstadoConta(admin.id, user.id, true), `Conta de ${user.name} reativada`, 'Não foi possível reativar a conta.')
    } else {
      setDeactivating(true)
    }
  }

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/utilizadores">Utilizadores</Link>
          </li>
          <li>
            <Link to={`/admin/utilizadores?q=${encodeURIComponent(user.email)}`}>{user.name}</Link>
          </li>
          <li aria-current="page">Editar</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Editar utilizador</h1>
        <p className="user-form__subtitle">Papel e permissões de acesso deste utilizador</p>
      </header>

      <div className="user-form__layout">
        <form className="user-form__main" noValidate onSubmit={submit}>
          <Card as="section" className="user-form__card" aria-labelledby="editar-papel">
            <h2 id="editar-papel" className="user-form__card-title">
              Papel e permissões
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
                hint={self ? 'Não podes alterar o teu próprio papel' : undefined}
                onChange={setRole}
              />
              {form.role !== 'estudante' && (
                <>
                  <Select
                    label="Âmbito"
                    options={scopeOptions}
                    value={form.scopeGroupId}
                    onChange={(event) => update('scopeGroupId', event.target.value)}
                  />
                  <Input
                    id={userFieldId('validUntil')}
                    label="Válido até"
                    type="date"
                    hint="Vazio = sem limite"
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
                As permissões abaixo vêm do papel {ROLE_LABELS[form.role]}. Podes ajustá-las uma a uma — as alterações
                ficam registadas no histórico.
              </p>
            )}
            <PermissionsField role={form.role} value={form.permissions} onChange={(value) => update('permissions', value)} />
          </Card>

          <Card as="section" className="user-form__card" aria-labelledby="editar-dados">
            <h2 id="editar-dados" className="user-form__card-title">
              Dados da conta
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
              Cancelar
            </Link>
            <Button type="submit" disabled={busy}>
              Guardar alterações
            </Button>
          </div>
        </form>

        <div className="user-form__aside">
          {request && requestGroup && (
            <Card as="section" className="user-form__card" aria-labelledby="editar-pedido">
              <h2 id="editar-pedido" className="user-form__card-title">
                Pedido de permissão
              </h2>
              <p className="user-form__muted">
                {firstName} pediu permissão de organizador para criar “{requestGroup.name}”. Ao aprovar, o papel passa a
                Organizador com as permissões do papel.
              </p>
              {request.submittedAt && (
                <p className="user-form__muted">Pedido feito {formatRelative(request.submittedAt)}</p>
              )}
              <div className="user-form__request-actions">
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => setRefusing(true)}>
                  Recusar
                </Button>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => aprovarPedido(admin.id, request),
                      `Permissão de organizador aprovada para ${user.name}`,
                      'Não foi possível aprovar o pedido.',
                    )
                  }
                >
                  Aprovar
                </Button>
              </div>
            </Card>
          )}

          <Card as="section" className="user-form__card" aria-labelledby="editar-conta">
            <h2 id="editar-conta" className="user-form__card-title">
              Conta
            </h2>
            <Toggle
              label="Conta ativa"
              checked={user.status !== 'inativo'}
              disabled={self || busy}
              onChange={(event) => toggleActive(event.target.checked)}
            />
            <Toggle
              label={`Avisar ${firstName} das alterações`}
              checked={notify && !self}
              disabled={self}
              onChange={(event) => setNotify(event.target.checked)}
            />
            {self && <p className="user-form__muted">Não podes desativar a tua própria conta.</p>}
          </Card>

          <Card as="section" className="user-form__card" aria-labelledby="editar-historico">
            <h2 id="editar-historico" className="user-form__card-title">
              Histórico de alterações
            </h2>
            {history.length === 0 ? (
              <p className="user-form__muted">Ainda não há alterações registadas.</p>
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
  const user = db?.users.find((item) => item.id === userId) ?? null
  useDocumentTitle(user ? `Editar · ${user.name}` : 'Editar utilizador')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar o utilizador: {error}</p>
  if (!db || !sessionUser) return <p className="user-form__muted">A carregar…</p>
  if (!user) return <NotFoundPage />

  // A `key` reinicia o formulário se o utilizador ou o papel mudarem noutro separador.
  return <EditUserForm key={`${user.id}:${user.role}`} db={db} user={user} admin={sessionUser} />
}

export default EditUserPage
