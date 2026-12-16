import { Link, NavLink, useLocation } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'
import type { Role } from '../../types'
import Chip from '../ui/Chip'
import { NAV, PROFILE_LABEL_KEYS, ROLE_HOME } from './nav'
import './Sidebar.css'

/** Props do menu lateral. */
export type SidebarProps = {
  role: Role
  onLogout?: () => void
  className?: string
}

/** Menu lateral com as entradas do perfil e o botão de terminar sessão. */
function Sidebar({ role, onLogout, className }: SidebarProps) {
  const classes = ['sidebar', className].filter(Boolean).join(' ')
  const { pathname } = useLocation()
  const { t } = useLanguage()
  // Marca o item como ativo também em sub-rotas que não estão debaixo do seu caminho (ex.: detalhe do evento).
  const matchesAlso = (paths?: string[]) =>
    paths?.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ?? false

  return (
    <aside className={classes}>
      <Link to={ROLE_HOME[role]} className="sidebar__logo" aria-label={t('layout.logoInicio')}>
        <span className="sidebar__wordmark" aria-hidden="true">
          upb
        </span>
        <span className="sidebar__product">UPB Connect</span>
      </Link>

      <Chip tone="primary" className="sidebar__profile">
        {t(PROFILE_LABEL_KEYS[role])}
      </Chip>

      <nav className="sidebar__nav" aria-label={t('layout.navegacao')}>
        {NAV[role].map(({ labelKey, path, icon: Icon, also }) => (
          <NavLink
            key={path}
            to={path}
            end={path === ROLE_HOME[role]}
            className={({ isActive }) =>
              ['sidebar__item', isActive || matchesAlso(also) ? 'sidebar__item--active' : null].filter(Boolean).join(' ')
            }
          >
            <Icon className="sidebar__icon" size={20} strokeWidth={2} aria-hidden="true" />
            <span>{t(labelKey)}</span>
          </NavLink>
        ))}
      </nav>

      <button type="button" className="sidebar__logout" onClick={onLogout}>
        {t('layout.terminarSessao')}
      </button>
    </aside>
  )
}

export default Sidebar
