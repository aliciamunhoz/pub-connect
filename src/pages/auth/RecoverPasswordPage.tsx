import { Fragment, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useLanguage } from '../../context/useLanguage'
import { useToast } from '../../context/useToast'
import { PUBLIC_ROUTES } from '../../routeTable'
import AuthLayout from './AuthLayout'

/** Validação simples do formato do email. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Recuperação de palavra-passe. É só demonstração: valida o email e mostra a confirmação, sem enviar nada. */
function RecoverPasswordPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [sentTo, setSentTo] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = email.trim()
    const message = !value
      ? t('auth.erroEmailVazio')
      : !EMAIL_PATTERN.test(value)
        ? t('auth.erroEmailInvalido')
        : undefined
    if (message) {
      setError(message)
      document.getElementById('recuperar-email')?.focus()
      return
    }
    setError(undefined)
    // Demonstração: não envia email; só mostra a confirmação com o endereço indicado.
    setSentTo(value)
    toast.success(t('recuperar.pedidoEnviado'))
  }

  return (
    <AuthLayout>
      <h1 className="auth__title">{t('recuperar.titulo')}</h1>
      <p className="auth__text">{t('recuperar.texto')}</p>

      <form className="auth__form" noValidate onSubmit={handleSubmit}>
        <Input
          id="recuperar-email"
          label={t('auth.emailInstitucional')}
          type="email"
          autoComplete="username"
          placeholder={t('auth.emailPlaceholder')}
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
              {/* O email fica a negrito: a frase é partida no marcador `{email}` para o inserir como elemento. */}
              {t('recuperar.enviadoPara')
                .split('{email}')
                .map((part, index) => (
                  <Fragment key={index}>
                    {index > 0 && <strong>{sentTo}</strong>}
                    {part}
                  </Fragment>
                ))}
            </p>
          ) : (
            <p className="auth__text">{t('recuperar.aviso')}</p>
          )}
        </div>

        <div className="auth__actions">
          <Button type="submit">{t('recuperar.enviar')}</Button>
          <Button variant="secondary" onClick={() => navigate(PUBLIC_ROUTES.login)}>
            {t('recuperar.voltar')}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}

export default RecoverPasswordPage
