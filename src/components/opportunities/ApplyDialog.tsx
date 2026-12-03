import Button from '../ui/Button'
import Modal from '../ui/Modal'
import type { Opportunity } from '../../types'

export type ApplyDialogProps = {
  opportunity: Opportunity | null
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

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
          <Button disabled={busy} onClick={onConfirm}>
            Confirmar candidatura
          </Button>
        </>
      }
    />
  )
}

export default ApplyDialog
