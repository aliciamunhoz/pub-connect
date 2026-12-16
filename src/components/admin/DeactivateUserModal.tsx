import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import { useLanguage } from '../../context/useLanguage'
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
  const { t } = useLanguage()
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
      title={t('desativar.titulo')}
      className="admin-modal"
      description={t('desativar.texto')}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('desativar.cancelar')}
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => user && onConfirm(user)}>
            {t('desativar.botao')}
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
            label={t('desativar.avisar')}
            checked={notify}
            onChange={(change) => setNotify(change.target.checked)}
          />
        </div>
      )}
    </Modal>
  )
}

export default DeactivateUserModal
