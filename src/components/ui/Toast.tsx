import { Check, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import './Toast.css'

export type ToastTone = 'success' | 'info'

export type ToastProps = {
  tone?: ToastTone
  leaving?: boolean
  action?: { label: string; onClick: () => void }
  children: ReactNode
}

const icons = {
  success: Check,
  info: Info,
}

function Toast({ tone = 'success', leaving = false, action, children }: ToastProps) {
  const Icon = icons[tone]
  const classes = ['toast', `toast--${tone}`, leaving ? 'toast--leaving' : null].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      <Icon className="toast__icon" size={16} strokeWidth={2.75} aria-hidden="true" />
      <span className="toast__message">{children}</span>
      {action && (
        <button type="button" className="toast__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  )
}

export default Toast
