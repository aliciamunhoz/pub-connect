import { createContext } from 'react'
import type { ToastTone } from '../components/ui/Toast'

/** Botão opcional dentro de um toast (ex.: "Anular"). */
export type ToastAction = {
  label: string
  onClick: () => void
}

/** Opções de um toast: cor, duração e ação. */
export type ToastOptions = {
  tone?: ToastTone
  // Milissegundos até o toast desaparecer.
  duration?: number
  action?: ToastAction
}

/** O que `useToast()` devolve. */
export type ToastApi = {
  show: (message: string, options?: ToastOptions) => void
  // Atalhos para as duas cores de toast.
  success: (message: string, duration?: number) => void
  info: (message: string, duration?: number) => void
}

/** Contexto dos toasts. Use `useToast()` para aceder. */
export const ToastContext = createContext<ToastApi | null>(null)
