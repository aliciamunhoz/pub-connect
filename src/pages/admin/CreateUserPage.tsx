import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CourseFields,
  InterestsField,
  InternationalField,
  NameEmailFields,
  PermissionsField,
  RoleSelect,
} from '../../components/admin/UserFormFields'
import { useUserForm } from '../../components/admin/useUserForm'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Toggle from '../../components/ui/Toggle'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { ROLE_SUMMARY, criarUtilizador, formularioUtilizadorVazio, interessesDisponiveis } from '../../data/formularioUtilizador'
import { resumoUtilizador } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData, User } from '../../types'
import '../../components/admin/UserForm.css'

/** Props do formulário. */
type FormProps = { db: AppData; admin: User }

/** Formulário de nova conta: dados, papel, permissões e interesses. */
function CreateUserForm({ db, admin }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const saved = useSavedSummary()
  const { form, shown, update, blur, setRole, check } = useUserForm(db, formularioUtilizadorVazio)
  const [busy, setBusy] = useState(false)
  const [interestOptions] = useState(() => interessesDisponiveis(db))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!check()) {
      toast.info('Corrige os campos assinalados antes de guardar.')
      return
    }
    setBusy(true)
    try {
      // Depois de criar, abre a lista filtrada pelo email da nova conta.
      const user = await criarUtilizador(admin.id, form)
      navigate(`/admin/utilizadores?q=${encodeURIComponent(user.email)}`)
      saved.show({
        title: 'Utilizador criado',
        description:
          form.welcome && user.status === 'ativo'
            ? `${user.name} recebeu um email de boas-vindas com as instruções de acesso.`
            : `A conta de ${user.name} já existe na plataforma.`,
        summary: resumoUtilizador(db, user),
        links: [{ label: 'Editar utilizador', to: `/admin/utilizadores/${encodeURIComponent(user.id)}/editar` }],
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível criar o utilizador.')
      setBusy(false)
    }
  }

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/utilizadores">Utilizadores</Link>
          </li>
          <li aria-current="page">Novo utilizador</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Novo utilizador</h1>
        <p className="user-form__subtitle">Os campos com * são obrigatórios</p>
      </header>

      <form className="user-form__layout" noValidate onSubmit={submit}>
        <Card as="section" className="user-form__card" aria-labelledby="novo-dados">
          <h2 id="novo-dados" className="user-form__card-title">
            Dados da conta
          </h2>
          <NameEmailFields form={form} shown={shown} update={update} blur={blur} />
          <div className={`user-form__row ${form.role === 'estudante' ? 'user-form__row--3' : 'user-form__row--2'}`}>
            <RoleSelect value={form.role} onChange={setRole} />
            <CourseFields form={form} shown={shown} update={update} blur={blur} />
          </div>
          <InternationalField form={form} update={update} />
          <InterestsField options={interestOptions} value={form.interests} onChange={(value) => update('interests', value)} />
          <PermissionsField
            role={form.role}
            value={form.permissions}
            grouped={false}
            onChange={(value) => update('permissions', value)}
          />
          <div className="user-form__actions">
            <Link to="/admin/utilizadores" className="btn btn--secondary btn--md">
              Cancelar
            </Link>
            <Button type="submit" disabled={busy}>
              Guardar utilizador
            </Button>
          </div>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="novo-resumo">
          <h2 id="novo-resumo" className="user-form__card-title">
            Resumo do papel
          </h2>
          <p className="user-form__muted">{ROLE_SUMMARY[form.role]}</p>
          <Toggle label="Conta ativa" checked={form.active} onChange={(event) => update('active', event.target.checked)} />
          <Toggle
            label="Enviar email de boas-vindas"
            checked={form.welcome && form.active}
            disabled={!form.active}
            onChange={(event) => update('welcome', event.target.checked)}
          />
        </Card>
      </form>
    </div>
  )
}

/** Página de novo utilizador. */
function CreateUserPage() {
  useDocumentTitle('Novo utilizador')
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !sessionUser) return <p className="user-form__muted">A carregar…</p>

  return <CreateUserForm db={db} admin={sessionUser} />
}

export default CreateUserPage
