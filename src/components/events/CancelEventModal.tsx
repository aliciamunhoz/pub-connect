import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import Textarea from '../ui/Textarea'
import type { AcademicEvent } from '../../types'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './CancelEventModal.css'

export type CancelOptions = { notificar: boolean; incluirMotivo: boolean }

export type CancelEventModalProps = {
  event: AcademicEvent
  open: boolean
  inscritos: number
  listaEspera: number
  busy: boolean
  onClose: () => void
  onConfirm: (motivo: string, options: CancelOptions) => void
}

function plural(count: number, one: string, many: string) {
  return count === 1 ? one : many.replace('{n}', String(count))
}

function audienceText(inscritos: number, listaEspera: number) {
  const parts = [
    inscritos > 0 ? plural(inscritos, 'o inscrito', 'os {n} inscritos') : null,
    listaEspera > 0 ? plural(listaEspera, 'a pessoa em lista de espera', 'as {n} pessoas em lista de espera') : null,
  ].filter(Boolean)
  if (parts.length === 0) return ''
  const text = parts.join(' e ')
  const verb = inscritos + listaEspera === 1 ? 'será avisado' : 'serão avisados'
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} ${verb} se mantiveres a opção ativa. `
}

function CancelEventModal({ event, open, inscritos, listaEspera, busy, onClose, onConfirm }: CancelEventModalProps) {
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const [notify, setNotify] = useState(true)
  const [includeReason, setIncludeReason] = useState(true)
  const [wasOpen, setWasOpen] = useState(open)

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setReason('')
      setTried(false)
      setNotify(true)
      setIncludeReason(true)
    }
  }

  const confirm = () => {
    setTried(true)
    if (!reason.trim()) {
      document.getElementById('cancelar-motivo')?.focus()
      return
    }
    onConfirm(reason.trim(), { notificar: notify, incluirMotivo: notify && includeReason })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon="!"
      title="Cancelar evento?"
      className="cancel-event"
      description={`O evento “${event.title}” (${joinMeta(formatDate(event.date), formatTime(event.date))}) passa para Cancelados. ${audienceText(
        inscritos,
        listaEspera,
      )}Esta ação não pode ser anulada.`}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Manter evento
          </Button>
          <Button variant="danger" disabled={busy} onClick={confirm}>
            Sim, cancelar evento
          </Button>
        </>
      }
    >
      <div className="cancel-event__body">
        <Textarea
          id="cancelar-motivo"
          label="Motivo do cancelamento"
          required
          rows={3}
          placeholder="Ex.: Indisponibilidade do orador convidado…"
          value={reason}
          error={tried && !reason.trim() ? 'Erro: indica o motivo do cancelamento' : undefined}
          onChange={(change) => setReason(change.target.value)}
        />
        <Checkbox
          label="Notificar inscritos e lista de espera (app + email)"
          checked={notify}
          onChange={(change) => setNotify(change.target.checked)}
        />
        <Checkbox
          label="Incluir o motivo na notificação"
          checked={notify && includeReason}
          disabled={!notify}
          onChange={(change) => setIncludeReason(change.target.checked)}
        />
      </div>
    </Modal>
  )
}

export default CancelEventModal
