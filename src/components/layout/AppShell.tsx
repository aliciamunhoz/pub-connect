import type { ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import type { Role } from '../../types'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import type { TopbarProps } from './Topbar'
import './AppShell.css'

export type AppShellProps = Omit<TopbarProps, 'className'> & {
  role: Role
  onLogout?: () => void
  children?: ReactNode
}

function AppShell({ role, onLogout, children, ...topbar }: AppShellProps) {
  return (
    <div className="app-shell">
      <a className="app-shell__skip" href="#conteudo">
        Saltar para o conteúdo
      </a>
      <Sidebar role={role} onLogout={onLogout} />
      <div className="app-shell__main">
        <Topbar {...topbar} />
        <main className="app-shell__content" id="conteudo" tabIndex={-1}>
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}

export default AppShell
