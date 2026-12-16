import type { ReactNode } from 'react'
import { Calendar, MapPin, Users } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { LANGUAGES } from '../../i18n/translate'
import type { MessageKey } from '../../i18n/translate'
import './Auth.css'

/** Destaques mostrados no painel lateral do login (ícone e chave de tradução do texto). */
const features: { icon: typeof Calendar; labelKey: MessageKey }[] = [
  { icon: Calendar, labelKey: 'auth.destaqueEventos' },
  { icon: Users, labelKey: 'auth.destaqueGrupos' },
  { icon: MapPin, labelKey: 'auth.destaqueMapa' },
]

/** Layout dos ecrãs de autenticação: painel de apresentação à esquerda e formulário à direita. */
function AuthLayout({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  // Antes do login o idioma fica guardado no navegador (ainda não há utilizador onde o guardar).
  const { language, setLanguage, t } = useLanguage()

  return (
    <div className="auth">
      <section className="auth__brand" aria-label="UPB Connect">
        <div className="auth__brand-mark" aria-hidden="true">
          <span className="auth__brand-word">upb</span>
          <span className="auth__brand-name">Connect</span>
        </div>
        <p className="auth__tagline">{t('auth.slogan')}</p>
        <ul className="auth__features">
          {features.map(({ icon: Icon, labelKey }) => (
            <li key={labelKey} className="auth__feature">
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              <span>{t(labelKey)}</span>
            </li>
          ))}
        </ul>
      </section>

      <main className="auth__panel">
        <div className="auth__content">
          <div className="auth__logo">
            <span className="auth__logo-word" aria-hidden="true">
              upb
            </span>
            <span className="auth__logo-name">UPB Connect</span>
          </div>

          {children}

          <div className="auth__language" role="group" aria-label={t('topo.idioma')}>
            <span>{t('auth.idioma')}</span>
            {LANGUAGES.map((item, index) => (
              <span key={item.value} className="auth__language-item">
                {index > 0 && <span aria-hidden="true">|</span>}
                <button
                  type="button"
                  className="auth__language-button"
                  lang={item.value}
                  aria-label={item.name}
                  aria-pressed={language === item.value}
                  onClick={() => void setLanguage(item.value)}
                >
                  {item.label}
                </button>
              </span>
            ))}
          </div>
        </div>
        {footer && <div className="auth__footer">{footer}</div>}
      </main>
    </div>
  )
}

export default AuthLayout
