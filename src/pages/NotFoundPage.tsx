import { useNavigate } from 'react-router-dom'
import { ROLE_HOME } from '../components/layout/nav'
import Button from '../components/ui/Button'
import { useLanguage } from '../context/useLanguage'
import { useSession } from '../context/useSession'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { PUBLIC_ROUTES } from '../routeTable'
import './NotFoundPage.css'

/** Página 404. `standalone` mostra-a em ecrã inteiro, fora do layout da app. */
function NotFoundPage({ standalone = false }: { standalone?: boolean }) {
  const navigate = useNavigate()
  const { user } = useSession()
  const { t } = useLanguage()
  useDocumentTitle(t('naoEncontrada.titulo'))

  // Sem sessão, o "início" é o login.
  const home = user ? ROLE_HOME[user.role] : PUBLIC_ROUTES.login
  // O React Router guarda a posição no histórico em `idx`; 0 significa que não há página anterior na app.
  const canGoBack = window.history.state?.idx > 0

  const content = (
    <section className="not-found" aria-labelledby="not-found-title">
      <div className="not-found__art" aria-hidden="true">
        <svg
          width="56"
          height="56"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
          <path d="M10 8.25a2.1 2.1 0 1 1 2.8 1.98c-.5.2-.8.62-.8 1.12V12" />
          <path d="M12 14.75h.01" />
        </svg>
      </div>
      <p className="not-found__code">404</p>
      <h1 id="not-found-title" className="not-found__title">
        {t('naoEncontrada.titulo')}
      </h1>
      <p className="not-found__text">
        {t('naoEncontrada.texto')}
      </p>
      <div className="not-found__actions">
        <Button variant="secondary" onClick={() => (canGoBack ? navigate(-1) : navigate(home, { replace: true }))}>
          {t('naoEncontrada.voltar')}
        </Button>
        <Button onClick={() => navigate(home)}>{user ? t('naoEncontrada.inicio') : t('naoEncontrada.login')}</Button>
      </div>
    </section>
  )

  // Fora do layout precisa do seu próprio `<main>`.
  return standalone ? <main className="not-found-page">{content}</main> : content
}

export default NotFoundPage
