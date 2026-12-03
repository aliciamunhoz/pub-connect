import { createContext } from 'react'
import type { ToastTone } from '../components/ui/Toast'

export type ToastAction = {
  label: string
  onClick: () => void
}

export type ToastOptions = {
  tone?: ToastTone
  duration?: number
  action?: ToastAction
}

export type ToastApi = {
  show: (message: string, options?: ToastOptions) => void
  success: (message: string, duration?: number) => void
  info: (message: string, duration?: number) => void
}

export const ToastContext = createContext<ToastApi | null>(null)
