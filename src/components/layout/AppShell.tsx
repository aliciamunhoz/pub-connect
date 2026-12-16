import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'
import type { Role } from '../../types'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import type { TopbarProps } from './Topbar'
import './AppShell.css'

/** Props da barra superior mais o perfil (para o menu) e o conteúdo. */
export type AppShellProps = Omit<TopbarProps, 'className'> & {
  role: Role
  onLogout?: () => void
  children?: ReactNode
}

/**
 * Estrutura das páginas autenticadas: menu lateral, barra superior e conteúdo.
 * Ao mudar de página, move o foco para o conteúdo e volta ao topo (acessibilidade com teclado e leitores de ecrã).
 */
function AppShell({ role, onLogout, children, ...topbar }: AppShellProps) {
  const { pathname } = useLocation()
  const { t } = useLanguage()
  const mainRef = useRef<HTMLElement>(null)
  const previous = useRef(pathname)

  useEffect(() => {
    // Só reage a mudanças de rota, não à primeira renderização.
    if (previous.current === pathname) return
    previous.current = pathname
    const main = mainRef.current
    // Se o foco já está no conteúdo (ex.: num campo), não o rouba.
    if (!main || main.contains(document.activeElement)) return
    // Leva o foco ao conteúdo, para o leitor de ecrã anunciar a nova página, e volta ao topo.
    main.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="app-shell">
      {/* Link escondido até receber foco, para saltar a navegação com o teclado. */}
      <a className="app-shell__skip" href="#conteudo">
        {t('layout.saltarConteudo')}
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
