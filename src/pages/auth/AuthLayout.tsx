import { useState } from 'react'
import type { ReactNode } from 'react'
import { Calendar, MapPin, Users } from 'lucide-react'
import type { Language } from '../../types'
import './Auth.css'

/** Destaques mostrados no painel lateral do login. */
const features = [
  { icon: Calendar, label: 'Eventos, workshops e feiras de emprego' },
  { icon: Users, label: 'Grupos de estudo e associações' },
  { icon: MapPin, label: 'Mapa interativo do campus' },
]

/** Idiomas do seletor. */
const languages: { value: Language; label: string; name: string }[] = [
  { value: 'pt', label: 'PT', name: 'Português' },
  { value: 'en', label: 'EN', name: 'English' },
]

/** Layout dos ecrãs de autenticação: painel de apresentação à esquerda e formulário à direita. */
function AuthLayout({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  // Antes do login o idioma escolhido só vive nesta página (ainda não há utilizador onde o guardar).
  const [language, setLanguage] = useState<Language>('pt')

  return (
    <div className="auth">
      <section className="auth__brand" aria-label="UPB Connect">
        <div className="auth__brand-mark" aria-hidden="true">
          <span className="auth__brand-word">upb</span>
          <span className="auth__brand-name">Connect</span>
        </div>
        <p className="auth__tagline">A tua vida académica num só lugar.</p>
        <ul className="auth__features">
          {features.map(({ icon: Icon, label }) => (
            <li key={label} className="auth__feature">
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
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

          <div className="auth__language" role="group" aria-label="Idioma">
            <span>Idioma:</span>
            {languages.map((item, index) => (
              <span key={item.value} className="auth__language-item">
                {index > 0 && <span aria-hidden="true">|</span>}
                <button
                  type="button"
                  className="auth__language-button"
                  lang={item.value}
                  aria-label={item.name}
                  aria-pressed={language === item.value}
                  onClick={() => setLanguage(item.value)}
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
