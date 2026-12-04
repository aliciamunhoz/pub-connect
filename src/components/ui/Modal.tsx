import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import './Modal.css'

export type ModalProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  icon?: ReactNode
  description?: ReactNode
  children?: ReactNode
  actions?: ReactNode
  className?: string
}

function Modal({ open, onClose, title, icon, description, children, actions, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      const active = document.activeElement
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const restoreFocus = () => {
    const target = opener.current
    opener.current = null
    requestAnimationFrame(() => {
      const active = document.activeElement
      if (active && active !== document.body && !ref.current?.contains(active)) return
      if (target?.isConnected) target.focus()
      else document.getElementById('conteudo')?.focus({ preventScroll: true })
    })
  }

  const classes = ['modal', className].filter(Boolean).join(' ')

  return (
    <dialog
      ref={ref}
      className={classes}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        restoreFocus()
        if (open) onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {open && (
        <div className="modal__content">
          {icon && (
            <div className="modal__icon" aria-hidden="true">
              {icon}
            </div>
          )}
          <h2 className="modal__title" id={titleId}>
            {title}
          </h2>
          {description && (
            <p className="modal__description" id={descriptionId}>
              {description}
            </p>
          )}
          {children}
          {actions && <div className="modal__actions">{actions}</div>}
        </div>
      )}
    </dialog>
  )
}

export default Modal
