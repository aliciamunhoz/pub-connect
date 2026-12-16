import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Modal from '../components/ui/Modal'
import SavedSummary from '../components/ui/SavedSummary'
import { alteracoes } from '../data/resumos'
import { t } from '../i18n/translate'
import { SavedSummaryContext } from './savedSummaryContext'
import type { Confirmacao, SavedSummaryApi } from './savedSummaryContext'

/**
 * Mostra o modal "O que foi gravado" depois de criar ou editar.
 * Fica acima das páginas, por isso o modal continua aberto mesmo depois de a página navegar para outro ecrã.
 */
function SavedSummaryProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Confirmacao | null>(null)
  const close = useCallback(() => setCurrent(null), [])
  // A API é estável (só expõe `setCurrent`), para não voltar a renderizar quem a usa.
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
                {current.closeLabel ?? t('comum.fechar')}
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
