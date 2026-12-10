import Button from '../ui/Button'
import Modal from '../ui/Modal'
import type { Opportunity } from '../../types'

/** `opportunity` a `null` fecha o diálogo. */
export type ApplyDialogProps = {
  opportunity: Opportunity | null
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

/** Confirmação antes de enviar uma candidatura. */
function ApplyDialog({ opportunity, busy, onCancel, onConfirm }: ApplyDialogProps) {
  return (
    <Modal
      open={!!opportunity}
      onClose={onCancel}
      icon="✓"
      title={opportunity ? `Candidatar-te a “${opportunity.title}”?` : ''}
      description={
        opportunity &&
        `Vais seguir para o portal de candidatura (${opportunity.entity}) para anexar o CV e a carta de motivação. Nesta simulação, a candidatura fica registada logo ao confirmar.`
      }
      actions={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
          {/* Desativado enquanto a candidatura é registada, para não a enviar duas vezes. */}
          <Button disabled={busy} onClick={onConfirm}>
            Confirmar candidatura
          </Button>
        </>
      }
    />
  )
}

export default ApplyDialog
