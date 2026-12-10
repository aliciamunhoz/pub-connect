import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Modal from '../components/ui/Modal'
import SavedSummary from '../components/ui/SavedSummary'
import { alteracoes } from '../data/resumos'
import { SavedSummaryContext } from './savedSummaryContext'
import type { Confirmacao, SavedSummaryApi } from './savedSummaryContext'

function SavedSummaryProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Confirmacao | null>(null)
  const close = useCallback(() => setCurrent(null), [])
  const api = useMemo<SavedSummaryApi>(() => ({ show: setCurrent }), [])

  return (
    <SavedSummaryContext.Provider value={api}>
      {children}
      <Modal
        open={current !== null}
        onClose={close}
        icon="OK"
        title={current?.title}
        description={current?.description}
        actions={
          current && (
            <>
              {current.links?.map((link) => (
                <Link key={link.to} to={link.to} className="btn btn--secondary btn--md" onClick={close}>
                  {link.label}
                </Link>
              ))}
              <button type="button" className="btn btn--primary btn--md" onClick={close}>
                {current.closeLabel ?? 'Fechar'}
              </button>
            </>
          )
        }
      >
        {current && (
          <SavedSummary
            summary={current.summary}
            changes={current.before ? alteracoes(current.before, current.summary) : undefined}
          />
        )}
      </Modal>
    </SavedSummaryContext.Provider>
  )
}

export default SavedSummaryProvider
