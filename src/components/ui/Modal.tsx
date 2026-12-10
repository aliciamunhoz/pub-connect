import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import './Modal.css'

/** Props do modal. `actions` são os botões do rodapé. */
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

/** Modal baseado em `<dialog>` nativo (que já prende o foco): fecha com Esc e devolve o foco a quem o abriu. */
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
      // Guarda quem abriu o modal, para lhe devolver o foco ao fechar.
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null
      // `showModal` põe o resto da página inerte e prende o foco dentro do modal.
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const restoreFocus = () => {
    const target = opener.current
    opener.current = null
    // Espera um frame: o foco só pode voltar depois de o `<dialog>` fechar.
    requestAnimationFrame(() => {
      const active = document.activeElement
      // Se o utilizador já pôs o foco noutro sítio (ex.: clicou num link), não o tira de lá.
      if (active && active !== document.body && !ref.current?.contains(active)) return
      if (target?.isConnected) target.focus()
      // Se quem abriu já não existe (ex.: a página mudou), foca o conteúdo principal.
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
        // Esc: deixa o pai decidir fechar, para o estado `open` ficar certo.
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        restoreFocus()
        if (open) onClose()
      }}
      onClick={(event) => {
        // Clicar no fundo (fora do conteúdo) fecha o modal.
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
