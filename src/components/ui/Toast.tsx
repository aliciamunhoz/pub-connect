import { Check, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import './Toast.css'

/** Cores do toast. */
export type ToastTone = 'success' | 'info'

/** Props do toast. `leaving` ativa a animação de saída. */
export type ToastProps = {
  tone?: ToastTone
  leaving?: boolean
  action?: { label: string; onClick: () => void }
  children: ReactNode
}

/** Ícone de cada cor. */
const icons = {
  success: Check,
  info: Info,
}

/** Mensagem curta temporária, com ação opcional (ex.: Anular). */
function Toast({ tone = 'success', leaving = false, action, children }: ToastProps) {
  // Escolhe o ícone pelo tom.
  const Icon = icons[tone]
  // `toast--leaving` ativa a animação de saída.
  const classes = ['toast', `toast--${tone}`, leaving ? 'toast--leaving' : null].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      {/* Ícone decorativo, escondido dos leitores de ecrã. */}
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
