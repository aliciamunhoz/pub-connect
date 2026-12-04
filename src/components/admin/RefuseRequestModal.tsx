import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import { MOTIVOS_RECUSA } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import './AdminModals.css'

export type RefuseRequestModalProps = {
  target: string | null
  busy: boolean
  onClose: () => void
  onConfirm: (recusa: Recusa) => void
}

type BodyProps = { target: string; onChange: (recusa: Recusa) => void; recusa: Recusa }

function RefuseRequestBody({ target, recusa, onChange }: BodyProps) {
  return (
    <div className="admin-modal__body">
      <p className="admin-modal__target">{target}</p>
      <Select
        label="Motivo"
        required
        options={MOTIVOS_RECUSA}
        value={recusa.motivo}
        onChange={(change) => onChange({ ...recusa, motivo: change.target.value })}
      />
      <Textarea
        label="Mensagem para quem fez o pedido (opcional)"
        rows={3}
        placeholder="Acrescenta mais detalhes ao pedido e volta a submetê-lo."
        value={recusa.mensagem}
        onChange={(change) => onChange({ ...recusa, mensagem: change.target.value })}
      />
      <Checkbox
        label="Avisar por email e na app"
        checked={recusa.notificar}
        onChange={(change) => onChange({ ...recusa, notificar: change.target.checked })}
      />
    </div>
  )
}

const initial = (): Recusa => ({ motivo: MOTIVOS_RECUSA[0].value, mensagem: '', notificar: true })

function RefuseRequestModal({ target, busy, onClose, onConfirm }: RefuseRequestModalProps) {
  const [recusa, setRecusa] = useState<Recusa>(initial)
  const [shown, setShown] = useState<string | null>(null)

  if (target !== shown) {
    setShown(target)
    setRecusa(initial())
  }

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      icon="!"
      title="Recusar pedido?"
      className="admin-modal"
      description="O pedido vai ser recusado e quem o submeteu será avisado. Indica o motivo para que possa corrigir o pedido e voltar a submetê-lo."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => onConfirm(recusa)}>
            Recusar pedido
          </Button>
        </>
      }
    >
      {target && <RefuseRequestBody target={target} recusa={recusa} onChange={setRecusa} />}
    </Modal>
  )
}

export default RefuseRequestModal
