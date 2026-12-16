import { Bell, Search } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'
import { LANGUAGES } from '../../i18n/translate'
import type { Language, Role } from '../../types'
import { ROLE_LABEL_KEYS } from '../ui/status'
import { ROLE_HOME } from './nav'
import './Topbar.css'

/** Dados do utilizador mostrados na barra superior. */
export type TopbarUser = {
  name: string
  initials: string
  role: Role
}

/** Props da barra superior. */
export type TopbarProps = {
  user: TopbarUser
  unreadCount?: number
  language?: Language
  onLanguageChange?: (language: Language) => void
  onSearch?: (query: string) => void
  onNotificationsClick?: () => void
  searchPlaceholder?: string
  className?: string
}

/** Barra superior: pesquisa, idioma, notificações e utilizador (que abre o perfil). */
function Topbar({
  user,
  unreadCount = 0,
  language = 'pt',
  onLanguageChange,
  onSearch,
  onNotificationsClick,
  searchPlaceholder,
  className,
}: TopbarProps) {
  const { t } = useLanguage()
  const [query, setQuery] = useState('')
  const roleLabel = t(ROLE_LABEL_KEYS[user.role])
  const classes = ['topbar', className].filter(Boolean).join(' ')
  // Acima de 99 mostra "99+" para o contador não alargar.
  const countLabel = unreadCount > 99 ? '99+' : String(unreadCount)

  return (
    <header className={classes}>
      <form
        className="topbar__search"
        role="search"
        onSubmit={(event) => {
          // Evita recarregar a página e entrega a pesquisa ao layout.
          event.preventDefault()
          onSearch?.(query.trim())
        }}
      >
        <Search className="topbar__search-icon" size={18} strokeWidth={2} aria-hidden="true" />
        <input
          type="search"
          className="topbar__search-input"
          placeholder={searchPlaceholder ?? t('topo.pesquisaPlaceholder')}
          aria-label={t('topo.pesquisaGlobal')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>

      <div className="topbar__actions">
        <div className="topbar__languages" role="group" aria-label={t('topo.idioma')}>
          {LANGUAGES.map((item, index) => (
            <span key={item.value} className="topbar__language-item">
              {index > 0 && (
                <span className="topbar__language-divider" aria-hidden="true">
                  |
                </span>
              )}
              <button
                type="button"
                className="topbar__language"
                lang={item.value}
                aria-label={item.name}
                aria-pressed={language === item.value}
                onClick={() => onLanguageChange?.(item.value)}
              >
                {item.label}
              </button>
            </span>
          ))}
        </div>

        <div className="topbar__notifications">
          <button
            type="button"
            className="topbar__bell"
            aria-label={unreadCount > 0 ? t('topo.notificacoesPorLer', { count: unreadCount }) : t('topo.notificacoes')}
            onClick={onNotificationsClick}
          >
            <Bell size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          {unreadCount > 0 && (
            <span className="topbar__count" aria-hidden="true">
              {countLabel}
            </span>
          )}
        </div>

        {/* O bloco do utilizador abre o perfil; o `aria-label` dá-lhe nome mesmo quando o texto está escondido (ecrãs estreitos). */}
        <NavLink
          to={`${ROLE_HOME[user.role]}/perfil`}
          className="topbar__user"
          aria-label={t('topo.meuPerfil', { name: user.name, role: roleLabel })}
        >
          <span className="topbar__avatar" aria-hidden="true">
            {user.initials}
          </span>
          <span className="topbar__identity" aria-hidden="true">
            <span className="topbar__name">{user.name}</span>
            <span className="topbar__role">{roleLabel}</span>
          </span>
        </NavLink>
      </div>
    </header>
  )
}

export default Topbar
