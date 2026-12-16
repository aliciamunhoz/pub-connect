import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ROLE_HOME } from '../../components/layout/nav'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import { ROLE_LABEL_KEYS } from '../../components/ui/status'
import { LoginError } from '../../context/sessionContext'
import type { LoginErrorCode } from '../../context/sessionContext'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { atualizarIdioma } from '../../data/estudante'
import type { MessageKey } from '../../i18n/translate'
import { PUBLIC_ROUTES } from '../../routeTable'
import type { Role } from '../../types'
import AuthLayout from './AuthLayout'
import ResetDemoData from './ResetDemoData'

/** Email preenchido no login para facilitar a demonstração. */
const DEMO_EMAIL = 'joao.martins@upb.pt'

/** Validação simples do formato do email. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Chave de tradução da mensagem de cada motivo de login recusado. */
const LOGIN_ERROR_KEYS: Record<LoginErrorCode, MessageKey> = {
  'email-vazio': 'auth.erroEmailVazio',
  'sem-conta': 'auth.erroSemConta',
  'conta-inativa': 'auth.erroContaInativa',
  'perfil-errado': 'auth.erroPerfil',
}

/** Mensagens de erro dos campos. */
type Errors = { email?: string; password?: string }

/**
 * Depois do login volta à página pedida, se for do perfil do utilizador; senão vai para a página inicial do perfil.
 */
function redirectTarget(from: unknown, role: Role) {
  const home = ROLE_HOME[role]
  // Só volta à página pedida se for da área do perfil que entrou; caso contrário, vai para o início.
  if (typeof from === 'string' && (from === home || from.startsWith(`${home}/`))) return from
  return home
}

/** Ecrã de login. A autenticação é simulada (ver `SessionProvider`); o SSO fica para o back-end. */
function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user, status, login } = useSession()
  const { language, t } = useLanguage()
  const [email, setEmail] = useState(DEMO_EMAIL)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  // Página que o utilizador tentou abrir antes do login (guardada pelo RoleLayout).
  const from: unknown = location.state?.from

  if (status === 'loading') return <p className="db-status">{t('layout.aCarregarSessao')}</p>
  // Quem já tem sessão não vê o login.
  if (user && !submitting) return <Navigate to={redirectTarget(from, user.role)} replace />

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Errors = {}
    const value = email.trim()
    if (!value) nextErrors.email = t('auth.erroEmailVazio')
    else if (!EMAIL_PATTERN.test(value)) nextErrors.email = t('auth.erroEmailInvalido')
    if (!password) nextErrors.password = t('auth.erroPasswordVazia')
    setErrors(nextErrors)
    // Leva o foco ao primeiro campo com erro.
    if (nextErrors.email || nextErrors.password) {
      document.getElementById(nextErrors.email ? 'login-email' : 'login-password')?.focus()
      return
    }

    setSubmitting(true)
    try {
      // Demonstração: entra pelo email; a palavra-passe só é verificada como preenchida.
      const signedIn = await login(email)
      // O idioma escolhido no login passa a ser o da conta, para a app continuar no idioma que estava no ecrã.
      if (signedIn.language !== language) await atualizarIdioma(signedIn.id, language).catch(() => undefined)
      toast.success(t('login.boasVindas', { name: signedIn.name.split(' ')[0] }))
      navigate(redirectTarget(from, signedIn.role), { replace: true })
    } catch (err) {
      // Mostra o erro da sessão como erro do campo de email, traduzido pelo código do motivo.
      const message =
        err instanceof LoginError
          ? t(LOGIN_ERROR_KEYS[err.code], { role: err.role ? t(ROLE_LABEL_KEYS[err.role]) : '' })
          : t('auth.erroGenerico')
      setErrors({ email: message })
      setSubmitting(false)
      document.getElementById('login-email')?.focus()
    }
  }

  return (
    <AuthLayout footer={<ResetDemoData />}>
      <h1 className="auth__title">{t('login.titulo')}</h1>
      <p className="auth__text">{t('login.texto')}</p>

      <form className="auth__form" noValidate onSubmit={handleSubmit}>
        <Input
          id="login-email"
          label={t('auth.emailInstitucional')}
          type="email"
          autoComplete="username"
          placeholder={t('auth.emailPlaceholder')}
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (errors.email) setErrors((current) => ({ ...current, email: undefined }))
          }}
        />
        <Input
          id="login-password"
          label={t('login.password')}
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          error={errors.password}
          onChange={(event) => {
            setPassword(event.target.value)
            if (errors.password) setErrors((current) => ({ ...current, password: undefined }))
          }}
        />

        <div className="auth__row">
          <Checkbox
            label={t('login.manterSessao')}
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <Link to={PUBLIC_ROUTES.recoverPassword} className="auth__link">
            {t('login.esqueci')}
          </Link>
        </div>

        <div className="auth__actions">
          <Button type="submit" disabled={submitting}>
            {submitting ? t('login.aEntrar') : t('login.entrar')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.info(t('login.ssoIndisponivel'))}
          >
            {t('login.sso')}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}

export default LoginPage
