import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { useLanguage } from '../../context/useLanguage'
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
  const { t } = useLanguage()
  return (
    <Modal
      open={!!opportunity}
      onClose={onCancel}
      icon="✓"
      title={opportunity ? t('oportunidades.candidatarTitulo', { title: opportunity.title }) : ''}
      description={
        opportunity && t('oportunidades.candidatarTexto', { entity: opportunity.entity })
      }
      actions={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {t('oportunidades.cancelar')}
          </Button>
          {/* Desativado enquanto a candidatura é registada, para não a enviar duas vezes. */}
          <Button disabled={busy} onClick={onConfirm}>
            {t('oportunidades.confirmarCandidatura')}
          </Button>
        </>
      }
    />
  )
}

export default ApplyDialog
