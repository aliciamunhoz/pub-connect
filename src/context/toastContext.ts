import { createContext } from 'react'
import type { ToastTone } from '../components/ui/Toast'

export type ToastOptions = {
  tone?: ToastTone
  duration?: number
}

export type ToastApi = {
  show: (message: string, options?: ToastOptions) => void
  success: (message: string, duration?: number) => void
  info: (message: string, duration?: number) => void
}

export const ToastContext = createContext<ToastApi | null>(null)
