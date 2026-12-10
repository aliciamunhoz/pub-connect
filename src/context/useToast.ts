import { useContext } from 'react'
import { ToastContext } from './toastContext'

/** Dá acesso aos toasts. Tem de ser usado dentro do `ToastProvider`. */
export function useToast() {
  const context = useContext(ToastContext)
  // Sem provider, falha cedo com uma mensagem clara em vez de um erro difícil de perceber.
  if (!context) throw new Error('useToast tem de ser usado dentro de <ToastProvider>')
  return context
}
