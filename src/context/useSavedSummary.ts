import { useContext } from 'react'
import { SavedSummaryContext } from './savedSummaryContext'

/** Dá acesso ao modal de confirmação com resumo. Tem de ser usado dentro do `SavedSummaryProvider`. */
export function useSavedSummary() {
  const context = useContext(SavedSummaryContext)
  // Sem provider, falha cedo com uma mensagem clara em vez de um erro difícil de perceber.
  if (!context) throw new Error('useSavedSummary tem de ser usado dentro de <SavedSummaryProvider>')
  return context
}
