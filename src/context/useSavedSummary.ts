import { useContext } from 'react'
import { SavedSummaryContext } from './savedSummaryContext'

export function useSavedSummary() {
  const context = useContext(SavedSummaryContext)
  if (!context) throw new Error('useSavedSummary tem de ser usado dentro de <SavedSummaryProvider>')
  return context
}
