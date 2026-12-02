import { Link, NavLink } from 'react-router-dom'
import type { Role } from '../../types'
import Chip from '../ui/Chip'
import { NAV, PROFILE_LABELS, ROLE_HOME } from './nav'
import './Sidebar.css'

export type SidebarProps = {
  role: Role
  onLogout?: () => void
  className?: string
}

function Sidebar({ role, onLogout, className }: SidebarProps) {
  const classes = ['sidebar', className].filter(Boolean).join(' ')

  return (
    <aside className={classes}>
      <Link to={ROLE_HOME[role]} className="sidebar__logo" aria-label="UPB Connect · Página inicial">
        <span className="sidebar__wordmark" aria-hidden="true">
          upb
        </span>
        <span className="sidebar__product">UPB Connect</span>
      </Link>

      <Chip tone="primary" className="sidebar__profile">
        {PROFILE_LABELS[role]}
      </Chip>

      <nav className="sidebar__nav" aria-label="Navegação principal">
        {NAV[role].map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === ROLE_HOME[role]}
            className={({ isActive }) => ['sidebar__item', isActive ? 'sidebar__item--active' : null].filter(Boolean).join(' ')}
          >
            <Icon className="sidebar__icon" size={20} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <button type="button" className="sidebar__logout" onClick={onLogout}>
        Terminar sessão
      </button>
    </aside>
  )
}

export default Sidebar
