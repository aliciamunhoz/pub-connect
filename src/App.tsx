import { useEffect, useState } from 'react'
import { loadDb } from './data/store'
import StyleGuide from './pages/StyleGuide'

function App() {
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

export default App
