import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useToast } from '../../context/useToast'
import { PUBLIC_ROUTES } from '../../routeTable'
import AuthLayout from './AuthLayout'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function RecoverPasswordPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [sentTo, setSentTo] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = email.trim()
    if (!value) return setError('Indica o teu email institucional.')
    if (!EMAIL_PATTERN.test(value)) return setError('Indica um email válido, por exemplo nome.apelido@upb.pt.')
    setError(undefined)
    setSentTo(value)
    toast.success('Pedido de recuperação enviado')
  }

  return (
    <AuthLayout>
      <h1 className="auth__title">Recuperar palavra-passe</h1>
      <p className="auth__text">
        Indica o teu email institucional e enviamos-te um link para criares uma nova palavra-passe.
      </p>

      <form className="auth__form" noValidate onSubmit={handleSubmit}>
        <Input
          label="Email institucional"
          type="email"
          autoComplete="username"
          placeholder="nome.apelido@upb.pt"
          value={email}
          error={error}
          onChange={(event) => {
            setEmail(event.target.value)
            setSentTo(null)
          }}
        />

        <div role="status">
          {sentTo ? (
            <p className="auth__notice">
              Se <strong>{sentTo}</strong> estiver registado, vais receber o link nos próximos minutos. Verifica
              também a pasta de spam.
            </p>
          ) : (
            <p className="auth__text">
              Se o email estiver registado, vais receber o link nos próximos minutos. Verifica também a pasta de
              spam.
            </p>
          )}
        </div>

        <div className="auth__actions">
          <Button type="submit">Enviar link de recuperação</Button>
          <Button variant="secondary" onClick={() => navigate(PUBLIC_ROUTES.login)}>
            Voltar ao login
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}

export default RecoverPasswordPage
