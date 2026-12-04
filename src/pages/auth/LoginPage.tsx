import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ROLE_HOME } from '../../components/layout/nav'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import { ROLE_LABELS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { PUBLIC_ROUTES } from '../../routeTable'
import type { Role } from '../../types'
import AuthLayout from './AuthLayout'
import ResetDemoData from './ResetDemoData'

const DEMO_ACCOUNTS: Record<Role, string> = {
  estudante: 'joao.martins@upb.pt',
  organizador: 'marta.lopes@upb.pt',
  admin: 'ana.ribeiro@upb.pt',
}

const roles = Object.keys(DEMO_ACCOUNTS) as Role[]

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Errors = { email?: string; password?: string }

function redirectTarget(from: unknown, role: Role) {
  const home = ROLE_HOME[role]
  if (typeof from === 'string' && (from === home || from.startsWith(`${home}/`))) return from
  return home
}

function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user, status, login } = useSession()
  const [role, setRole] = useState<Role>('estudante')
  const [email, setEmail] = useState(DEMO_ACCOUNTS.estudante)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const from: unknown = location.state?.from

  if (status === 'loading') return <p className="db-status">A carregar sessão…</p>
  if (user && !submitting) return <Navigate to={redirectTarget(from, user.role)} replace />

  const chooseRole = (next: Role) => {
    setRole(next)
    setEmail(DEMO_ACCOUNTS[next])
    setErrors({})
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Errors = {}
    const value = email.trim()
    if (!value) nextErrors.email = 'Erro: indica o teu email institucional'
    else if (!EMAIL_PATTERN.test(value)) nextErrors.email = 'Erro: indica um email válido, por exemplo nome.apelido@upb.pt'
    if (!password) nextErrors.password = 'Erro: indica a tua palavra-passe'
    setErrors(nextErrors)
    if (nextErrors.email || nextErrors.password) {
      document.getElementById(nextErrors.email ? 'login-email' : 'login-password')?.focus()
      return
    }

    setSubmitting(true)
    try {
      const signedIn = await login(email, role)
      toast.success(`Bem-vindo(a), ${signedIn.name.split(' ')[0]}!`)
      navigate(redirectTarget(from, signedIn.role), { replace: true })
    } catch (err) {
      const message = (err instanceof Error ? err.message : 'Não foi possível entrar.').replace(/\.$/, '')
      setErrors({ email: `Erro: ${message.charAt(0).toLowerCase()}${message.slice(1)}` })
      setSubmitting(false)
      document.getElementById('login-email')?.focus()
    }
  }

  return (
    <AuthLayout>
      <h1 className="auth__title">Entrar</h1>
      <p className="auth__text">Acede com a tua conta institucional da UPB.</p>

      <form className="auth__form" noValidate onSubmit={handleSubmit}>
        <fieldset className="auth__profiles">
          <legend>Perfil de demonstração</legend>
          <div className="auth__profile-options">
            {roles.map((item) => (
              <label key={item} className="auth__profile">
                <input
                  type="radio"
                  name="perfil"
                  value={item}
                  checked={role === item}
                  onChange={() => chooseRole(item)}
                />
                <span>{ROLE_LABELS[item]}</span>
              </label>
            ))}
          </div>
        </fieldset>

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
      <ResetDemoData />
    </AuthLayout>
  )
}

export default LoginPage
