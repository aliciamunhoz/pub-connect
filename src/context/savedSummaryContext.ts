import { createContext } from 'react'
import type { ResumoGravado } from '../data/resumos'

/** Botão secundário do modal que leva a outra página. */
export type ConfirmacaoLink = {
  label: string
  to: string
}

/**
 * Conteúdo do modal de confirmação. Com `before`, o modal mostra só os campos que mudaram entre `before` e `summary`.
 */
export type Confirmacao = {
  title: string
  description?: string
  // Estado gravado (depois da ação).
  summary: ResumoGravado
  // Estado anterior, só nas edições; com ele, o modal mostra só o que mudou.
  before?: ResumoGravado
  links?: ConfirmacaoLink[]
  // Texto do botão principal; por defeito "Fechar".
  closeLabel?: string
}

/** API exposta às páginas para abrir o modal. */
export type SavedSummaryApi = {
  show: (confirmacao: Confirmacao) => void
}

/** Contexto do modal de confirmação. Use `useSavedSummary()` para aceder. */
export const SavedSummaryContext = createContext<SavedSummaryApi | null>(null)
