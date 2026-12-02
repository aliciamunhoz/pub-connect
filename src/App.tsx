import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import RoleLayout from './components/layout/RoleLayout'
import { ROLE_HOME } from './components/layout/nav'
import { loadDb } from './data/store'
import EmptyPage from './pages/EmptyPage'
import StyleGuide from './pages/StyleGuide'
import type { Role } from './types'

const roles: Role[] = ['estudante', 'organizador', 'admin']

function StyleGuidePage() {
  const [eventCount, setEventCount] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadDb()
      .then((db) => {
        if (active) setEventCount(db.events.length)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <p className="db-status" data-testid="event-count">
        {error ?? (eventCount === null ? 'A carregar dados…' : `${eventCount} eventos carregados`)}
      </p>
      <StyleGuide />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StyleGuidePage />} />
        {roles.map((role) => (
          <Route key={role} path={ROLE_HOME[role]} element={<RoleLayout role={role} />}>
            <Route index element={<EmptyPage />} />
            <Route path="*" element={<EmptyPage />} />
          </Route>
        ))}
      </Routes>
    </BrowserRouter>
  )
}

export default App
