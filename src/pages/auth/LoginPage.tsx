import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ROLE_HOME } from '../../components/layout/nav'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { PUBLIC_ROUTES } from '../../routeTable'
import type { Role } from '../../types'
import AuthLayout from './AuthLayout'
import ResetDemoData from './ResetDemoData'

/** Email preenchido no login para facilitar a demonstração. */
const DEMO_EMAIL = 'joao.martins@upb.pt'

/** Validação simples do formato do email. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
  const [email, setEmail] = useState(DEMO_EMAIL)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  // Página que o utilizador tentou abrir antes do login (guardada pelo RoleLayout).
  const from: unknown = location.state?.from

  if (status === 'loading') return <p className="db-status">A carregar sessão…</p>
  // Quem já tem sessão não vê o login.
  if (user && !submitting) return <Navigate to={redirectTarget(from, user.role)} replace />

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Errors = {}
    const value = email.trim()
    if (!value) nextErrors.email = 'Erro: indica o teu email institucional'
    else if (!EMAIL_PATTERN.test(value)) nextErrors.email = 'Erro: indica um email válido, por exemplo nome.apelido@upb.pt'
    if (!password) nextErrors.password = 'Erro: indica a tua palavra-passe'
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
      toast.success(`Bem-vindo(a), ${signedIn.name.split(' ')[0]}!`)
      navigate(redirectTarget(from, signedIn.role), { replace: true })
    } catch (err) {
      // Mostra o erro da sessão como erro do campo de email, no formato "Erro: …".
      const message = (err instanceof Error ? err.message : 'Não foi possível entrar.').replace(/\.$/, '')
      setErrors({ email: `Erro: ${message.charAt(0).toLowerCase()}${message.slice(1)}` })
      setSubmitting(false)
      document.getElementById('login-email')?.focus()
    }
  }

  return (
    <AuthLayout footer={<ResetDemoData />}>
      <h1 className="auth__title">Entrar</h1>
      <p className="auth__text">Acede com a tua conta institucional da UPB.</p>

      <form className="auth__form" noValidate onSubmit={handleSubmit}>
        <Input
          id="login-email"
          label="Email institucional"
          type="email"
          autoComplete="username"
          placeholder="nome.apelido@upb.pt"
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (errors.email) setErrors((current) => ({ ...current, email: undefined }))
          }}
        />
        <Input
          id="login-password"
          label="Palavra-passe"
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
            label="Manter sessão iniciada"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <Link to={PUBLIC_ROUTES.recoverPassword} className="auth__link">
            Esqueci-me da palavra-passe
          </Link>
        </div>

        <div className="auth__actions">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'A entrar…' : 'Entrar'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.info('O SSO institucional ainda não está disponível nesta demonstração.')}
          >
            Entrar com SSO institucional
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}

export default LoginPage
