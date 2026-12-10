import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import { MOTIVOS_RECUSA } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import './AdminModals.css'

/** Recusa de um pedido de aprovação (evento/grupo) ou de um pedido de permissão. */
export type RefuseRequestVariant = 'pedido' | 'permissao'

/** Textos do modal para cada variante. */
const COPY: Record<
  RefuseRequestVariant,
  { title: string; description: string; message: string; placeholder: string; notify: string }
> = {
  pedido: {
    title: 'Recusar pedido?',
    description:
      'O pedido vai ser recusado e quem o submeteu será avisado. Indica o motivo para que possa corrigir o pedido e voltar a submetê-lo.',
    message: 'Mensagem para quem fez o pedido (opcional)',
    placeholder: 'Acrescenta mais detalhes ao pedido e volta a submetê-lo.',
    notify: 'Avisar por email e na app',
  },
  permissao: {
    title: 'Recusar pedido de permissão?',
    description:
      'O pedido vai ser recusado e o utilizador mantém as permissões que já tinha. Indica o motivo para que possa corrigir o pedido e voltar a submetê-lo.',
    message: 'Mensagem para o utilizador (opcional)',
    placeholder: 'Acrescenta mais detalhes sobre o que pretendes fazer com esta permissão e volta a submeter o pedido.',
    notify: 'Avisar o utilizador por email e na app',
  },
}

/** `target` é o nome do que se recusa; `null` fecha o modal. */
export type RefuseRequestModalProps = {
  target: string | null
  variant?: RefuseRequestVariant
  busy: boolean
  onClose: () => void
  onConfirm: (recusa: Recusa) => void
}

/** Props do conteúdo do modal. */
type BodyProps = {
  target: string
  variant: RefuseRequestVariant
  onChange: (recusa: Recusa) => void
  recusa: Recusa
}

/** Campos da recusa: motivo, mensagem e se o requerente é avisado. */
function RefuseRequestBody({ target, variant, recusa, onChange }: BodyProps) {
  const copy = COPY[variant]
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
        label={copy.message}
        rows={3}
        placeholder={copy.placeholder}
        value={recusa.mensagem}
        onChange={(change) => onChange({ ...recusa, mensagem: change.target.value })}
      />
      <Checkbox
        label={copy.notify}
        checked={recusa.notificar}
        onChange={(change) => onChange({ ...recusa, notificar: change.target.checked })}
      />
    </div>
  )
}

/** Estado inicial: primeiro motivo, sem mensagem e com aviso ligado. */
const initial = (): Recusa => ({ motivo: MOTIVOS_RECUSA[0].value, mensagem: '', notificar: true })

/** Modal para recusar um pedido com motivo e mensagem opcional. */
function RefuseRequestModal({ target, variant = 'pedido', busy, onClose, onConfirm }: RefuseRequestModalProps) {
  const [recusa, setRecusa] = useState<Recusa>(initial)
  const [shown, setShown] = useState<string | null>(null)

  // Ao abrir para outro pedido, repõe o motivo e a mensagem por defeito.
  if (target !== shown) {
    setShown(target)
    setRecusa(initial())
  }

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      icon="!"
      title={COPY[variant].title}
      className="admin-modal"
      description={COPY[variant].description}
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
      {target && <RefuseRequestBody target={target} variant={variant} recusa={recusa} onChange={setRecusa} />}
    </Modal>
  )
}

export default RefuseRequestModal
