import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import { membersLabel } from '../../data/grupos'
import type { Group } from '../../types'
import './AdminModals.css'

/** `group` a `null` fecha o modal. */
export type ArchiveGroupModalProps = {
  group: Group | null
  busy: boolean
  onClose: () => void
  onConfirm: (group: Group, avisar: boolean) => void
}

/** Pede confirmação antes de arquivar um grupo, explicando o que acontece aos membros. */
function ArchiveGroupModal({ group, busy, onClose, onConfirm }: ArchiveGroupModalProps) {
  const [notify, setNotify] = useState(true)
  const [shown, setShown] = useState<string | null>(null)

  // Ao abrir para outro grupo, volta a ativar o aviso aos membros.
  if ((group?.id ?? null) !== shown) {
    setShown(group?.id ?? null)
    setNotify(true)
  }

  return (
    <Modal
      open={group !== null}
      onClose={onClose}
      icon="!"
      title="Arquivar grupo?"
      className="admin-modal"
      description="O grupo deixa de aparecer aos estudantes e não aceita novos membros. Os membros, as sessões e o histórico são mantidos."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => group && onConfirm(group, notify)}>
            Arquivar grupo
          </Button>
        </>
      }
    >
      {group && (
        <div className="admin-modal__body">
          <p className="admin-modal__target">
            {group.name} · {membersLabel(group.membersCount)}
          </p>
          {group.managerId && (
            <Checkbox
              label="Avisar o responsável do grupo"
              checked={notify}
              onChange={(change) => setNotify(change.target.checked)}
            />
          )}
        </div>
      )}
    </Modal>
  )
}

export default ArchiveGroupModal
