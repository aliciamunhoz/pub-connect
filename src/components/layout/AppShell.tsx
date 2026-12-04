import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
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
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const previous = useRef(pathname)

  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    const main = mainRef.current
    if (!main || main.contains(document.activeElement)) return
    main.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="app-shell">
      <a className="app-shell__skip" href="#conteudo">
        Saltar para o conteúdo
      </a>
      <Sidebar role={role} onLogout={onLogout} />
      <div className="app-shell__main">
        <Topbar {...topbar} />
        <main ref={mainRef} className="app-shell__content" id="conteudo" tabIndex={-1}>
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}

export default AppShell
