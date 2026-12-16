import { useState } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Modal from '../ui/Modal'
import Textarea from '../ui/Textarea'
import { useLanguage } from '../../context/useLanguage'
import { t, tc } from '../../i18n/translate'
import type { AcademicEvent } from '../../types'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './CancelEventModal.css'

/** Se os inscritos são avisados e se a mensagem inclui o motivo. */
export type CancelOptions = { notificar: boolean; incluirMotivo: boolean }

/** Props do modal de cancelamento. */
export type CancelEventModalProps = {
  event: AcademicEvent
  open: boolean
  inscritos: number
  listaEspera: number
  busy: boolean
  onClose: () => void
  onConfirm: (motivo: string, options: CancelOptions) => void
}

/** Frase com quantas pessoas vão ser afetadas pelo cancelamento. */
function audienceText(inscritos: number, listaEspera: number) {
  const parts = [
    inscritos > 0 ? tc(inscritos, 'cancelar.inscritos.um', 'cancelar.inscritos.varios') : null,
    listaEspera > 0 ? tc(listaEspera, 'cancelar.espera.um', 'cancelar.espera.varios') : null,
  ].filter(Boolean)
  // Ninguém para avisar: não mostra a frase.
  if (parts.length === 0) return ''
  const text = parts.join(t('cancelar.e'))
  // Primeira letra em maiúscula, porque a frase começa pelo sujeito.
  const who = `${text.charAt(0).toUpperCase()}${text.slice(1)}`
  // O verbo concorda com o total de pessoas avisadas (singular ou plural).
  return tc(inscritos + listaEspera, 'cancelar.avisado.um', 'cancelar.avisado.varios', { who })
}

/** Pede o motivo e confirmação antes de cancelar um evento. */
function CancelEventModal({ event, open, inscritos, listaEspera, busy, onClose, onConfirm }: CancelEventModalProps) {
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const [notify, setNotify] = useState(true)
  const [includeReason, setIncludeReason] = useState(true)
  const [wasOpen, setWasOpen] = useState(open)
  // Volta a desenhar o modal quando o idioma muda.
  const { t } = useLanguage()

  // Ao reabrir, limpa o formulário durante a renderização (sem efeito, como recomenda o React).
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
    // O motivo é obrigatório; se faltar, leva o foco ao campo.
    if (!reason.trim()) {
      document.getElementById('cancelar-motivo')?.focus()
      return
    }
    // Só inclui o motivo no aviso se os participantes forem avisados.
    onConfirm(reason.trim(), { notificar: notify, incluirMotivo: notify && includeReason })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon="!"
      title={t('cancelar.titulo')}
      className="cancel-event"
      description={t('cancelar.descricao', {
        title: event.title,
        when: joinMeta(formatDate(event.date), formatTime(event.date)),
        audience: audienceText(inscritos, listaEspera),
      })}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancelar.manter')}
          </Button>
          <Button variant="danger" disabled={busy} onClick={confirm}>
            {t('cancelar.confirmar')}
          </Button>
        </>
      }
    >
      <div className="cancel-event__body">
        <Textarea
          id="cancelar-motivo"
          label={t('cancelar.motivo')}
          required
          rows={3}
          placeholder={t('cancelar.motivoPlaceholder')}
          value={reason}
          error={tried && !reason.trim() ? t('cancelar.erroMotivo') : undefined}
          onChange={(change) => setReason(change.target.value)}
        />
        <Checkbox
          label={t('cancelar.notificar')}
          checked={notify}
          onChange={(change) => setNotify(change.target.checked)}
        />
        <Checkbox
          label={t('cancelar.incluirMotivo')}
          checked={notify && includeReason}
          disabled={!notify}
          onChange={(change) => setIncludeReason(change.target.checked)}
        />
      </div>
    </Modal>
  )
}

export default CancelEventModal
