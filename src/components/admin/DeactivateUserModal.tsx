import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import type { User } from '../../types'
import './AdminModals.css'

/** `user` a `null` fecha o modal. */
export type DeactivateUserModalProps = {
  user: User | null
  busy: boolean
  onClose: () => void
  onConfirm: (user: User) => void
}

/** Pede confirmação antes de desativar uma conta. */
function DeactivateUserModal({ user, busy, onClose, onConfirm }: DeactivateUserModalProps) {
  const [notify, setNotify] = useState(true)
  const [shown, setShown] = useState<string | null>(null)

  // Ao abrir para outro utilizador, volta a ativar o aviso.
  if ((user?.id ?? null) !== shown) {
    setShown(user?.id ?? null)
    setNotify(true)
  }

  return (
    <Modal
      open={user !== null}
      onClose={onClose}
      icon="!"
      title="Desativar conta?"
      className="admin-modal"
      description="A conta deixa de poder iniciar sessão na UPB Connect. Os dados e o histórico são mantidos e a conta pode ser reativada a qualquer momento."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => user && onConfirm(user)}>
            Desativar conta
          </Button>
        </>
      }
    >
      {user && (
        <div className="admin-modal__body">
          <p className="admin-modal__target">
            {user.name} · {user.email}
          </p>
          <Checkbox
            label="Avisar o utilizador por email"
            checked={notify}
            onChange={(change) => setNotify(change.target.checked)}
          />
        </div>
      )}
    </Modal>
  )
}

export default DeactivateUserModal
