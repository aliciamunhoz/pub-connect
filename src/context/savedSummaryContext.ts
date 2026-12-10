import { createContext } from 'react'
import type { ResumoGravado } from '../data/resumos'

export type ConfirmacaoLink = {
  label: string
  to: string
}

export type Confirmacao = {
  title: string
  description?: string
  summary: ResumoGravado
  before?: ResumoGravado
  links?: ConfirmacaoLink[]
  closeLabel?: string
}

export type SavedSummaryApi = {
  show: (confirmacao: Confirmacao) => void
}

export const SavedSummaryContext = createContext<SavedSummaryApi | null>(null)
