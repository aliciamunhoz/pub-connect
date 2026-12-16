import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import { MOTIVOS_RECUSA } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import { useLanguage } from '../../context/useLanguage'
import type { MessageKey } from '../../i18n/translate'
import './AdminModals.css'

/** Recusa de um pedido de aprovação (evento/grupo) ou de um pedido de permissão. */
export type RefuseRequestVariant = 'pedido' | 'permissao'

/** Textos do modal para cada variante. */
const COPY: Record<
  RefuseRequestVariant,
  { title: MessageKey; description: MessageKey; message: MessageKey; placeholder: MessageKey; notify: MessageKey }
> = {
  pedido: {
    title: 'recusa.tituloPedido',
    description: 'recusa.textoPedido',
    message: 'recusa.mensagemPedido',
    placeholder: 'recusa.placeholderPedido',
    notify: 'recusa.avisarPedido',
  },
  permissao: {
    title: 'recusa.tituloPermissao',
    description: 'recusa.textoPermissao',
    message: 'recusa.mensagemPermissao',
    placeholder: 'recusa.placeholderPermissao',
    notify: 'recusa.avisarPermissao',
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
  const { t } = useLanguage()
  const copy = COPY[variant]
  return (
    <div className="admin-modal__body">
      <p className="admin-modal__target">{target}</p>
      <Select
        label={t('recusa.motivo')}
        required
        options={MOTIVOS_RECUSA}
        value={recusa.motivo}
        onChange={(change) => onChange({ ...recusa, motivo: change.target.value })}
      />
      <Textarea
        label={t(copy.message)}
        rows={3}
        placeholder={t(copy.placeholder)}
        value={recusa.mensagem}
        onChange={(change) => onChange({ ...recusa, mensagem: change.target.value })}
      />
      <Checkbox
        label={t(copy.notify)}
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
  const { t } = useLanguage()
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
      title={t(COPY[variant].title)}
      className="admin-modal"
      description={t(COPY[variant].description)}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('recusa.cancelar')}
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => onConfirm(recusa)}>
            {t('recusa.botao')}
          </Button>
        </>
      }
    >
      {target && <RefuseRequestBody target={target} variant={variant} recusa={recusa} onChange={setRecusa} />}
    </Modal>
  )
}

export default RefuseRequestModal
