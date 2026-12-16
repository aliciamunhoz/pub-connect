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
import { useLanguage } from '../../context/useLanguage'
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
  const { t } = useLanguage()
  const saved = useSavedSummary()
  const { form, shown, update, blur, setRole, check } = useUserForm(db, formularioUtilizadorVazio)
  const [busy, setBusy] = useState(false)
  const [interestOptions] = useState(() => interessesDisponiveis(db))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!check()) {
      toast.info(t('novoUtilizador.corrige'))
      return
    }
    setBusy(true)
    try {
      // Depois de criar, abre a lista filtrada pelo email da nova conta.
      const user = await criarUtilizador(admin.id, form)
      navigate(`/admin/utilizadores?q=${encodeURIComponent(user.email)}`)
      saved.show({
        title: t('novoUtilizador.criado'),
        description:
          form.welcome && user.status === 'ativo'
            ? t('novoUtilizador.boasVindas', { name: user.name })
            : t('novoUtilizador.jaExiste', { name: user.name }),
        summary: resumoUtilizador(db, user),
        links: [{ label: t('novoUtilizador.editar'), to: `/admin/utilizadores/${encodeURIComponent(user.id)}/editar` }],
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('novoUtilizador.erro'))
      setBusy(false)
    }
  }

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/utilizadores">{t('listaUtilizadores.titulo')}</Link>
          </li>
          <li aria-current="page">{t('novoUtilizador.titulo')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('novoUtilizador.titulo')}</h1>
        <p className="user-form__subtitle">{t('novoUtilizador.obrigatorios')}</p>
      </header>

      <form className="user-form__layout" noValidate onSubmit={submit}>
        <Card as="section" className="user-form__card" aria-labelledby="novo-dados">
          <h2 id="novo-dados" className="user-form__card-title">
            {t('novoUtilizador.dadosConta')}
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
              {t('novoUtilizador.cancelar')}
            </Link>
            <Button type="submit" disabled={busy}>
              {t('novoUtilizador.guardar')}
            </Button>
          </div>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="novo-resumo">
          <h2 id="novo-resumo" className="user-form__card-title">
            {t('novoUtilizador.resumoPapel')}
          </h2>
          <p className="user-form__muted">{ROLE_SUMMARY[form.role]}</p>
          <Toggle label={t('novoUtilizador.contaAtiva')} checked={form.active} onChange={(event) => update('active', event.target.checked)} />
          <Toggle
            label={t('novoUtilizador.enviarBoasVindas')}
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
  const { t } = useLanguage()
  useDocumentTitle(t('novoUtilizador.titulo'))
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  return <CreateUserForm db={db} admin={sessionUser} />
}

export default CreateUserPage
