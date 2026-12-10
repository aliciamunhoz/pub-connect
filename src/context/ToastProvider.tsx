import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Toast from '../components/ui/Toast'
import type { ToastTone } from '../components/ui/Toast'
import { ToastContext } from './toastContext'
import type { ToastAction, ToastApi, ToastOptions } from './toastContext'

/** Toast visível. `leaving` ativa a animação de saída antes de ser removido. */
type ToastItem = {
  id: number
  message: string
  tone: ToastTone
  leaving: boolean
  action?: ToastAction
}

/** Tempos em milissegundos e número máximo de toasts visíveis em simultâneo. */
const DEFAULT_DURATION = 3000
const EXIT_DURATION = 200
const MAX_TOASTS = 3

/** Mostra mensagens curtas (toasts) no canto do ecrã e remove-as automaticamente. */
function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Set<number>())

  useEffect(() => {
    const active = timers.current
    return () => {
      // Ao desmontar, cancela os temporizadores pendentes.
      active.forEach((timer) => window.clearTimeout(timer))
      active.clear()
    }
  }, [])

  const schedule = useCallback((callback: () => void, delay: number) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer)
      callback()
    }, delay)
    timers.current.add(timer)
  }, [])

  const show = useCallback(
    (message: string, { tone = 'success', duration = DEFAULT_DURATION, action }: ToastOptions = {}) => {
      const id = nextId.current++
      // Mostra no máximo MAX_TOASTS; os mais antigos saem.
      setToasts((current) => [...current, { id, message, tone, leaving: false, action }].slice(-MAX_TOASTS))
      schedule(() => {
        // Pouco antes do fim, ativa a animação de saída…
        setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)))
      }, Math.max(duration - EXIT_DURATION, 0))
      schedule(() => {
        // …e no fim remove o toast.
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, duration)
    },
    [schedule],
  )

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message, duration) => show(message, { tone: 'success', duration }),
      info: (message, duration) => show(message, { tone: 'info', duration }),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" aria-live="polite">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            tone={toast.tone}
            leaving={toast.leaving}
            action={
              toast.action && {
                label: toast.action.label,
                onClick: () => {
                  toast.action?.onClick()
                  dismiss(toast.id)
                },
              }
            }
          >
            {toast.message}
          </Toast>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export default ToastProvider
