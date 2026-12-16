import { Clock } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { useLanguage } from '../../context/useLanguage'
import { formatDate, formatTime } from '../../utils/format'
import type { RegistrationResult } from './useEventRegistration'

/** `result` a `null` fecha o diálogo. */
export type RegistrationDialogProps = {
  result: RegistrationResult | null
  onClose: () => void
}

/** Destinos dos botões do diálogo. */
const AGENDA_PATH = '/estudante/agenda'
const PARTICIPATIONS_PATH = '/estudante/participacoes'

/** Confirma a inscrição (ou a entrada na lista de espera) e sugere os próximos passos. */
function RegistrationDialog({ result, onClose }: RegistrationDialogProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { t } = useLanguage()
  const event = result?.event
  const waitlisted = result?.status === 'lista-espera'
  // Data, hora e, se houver, o local, ex.: "16/12/2026 às 17:00, Sala A1.03".
  const when = event
    ? [t('evento.dataAs', { date: formatDate(event.date), time: formatTime(event.date) }), event.location]
        .filter(Boolean)
        .join(', ')
    : ''

  const goTo = (path: string) => {
    onClose()
    // Se já está nessa página, basta fechar o modal.
    if (pathname !== path) navigate(path)
  }

  return (
    <Modal
      open={!!result}
      onClose={onClose}
      icon={waitlisted ? <Clock size={26} strokeWidth={2} /> : 'OK'}
      title={waitlisted ? t('inscricao.tituloEspera') : t('inscricao.tituloConfirmada')}
      description={
        event &&
        (waitlisted
          ? t('inscricao.textoEspera', { title: event.title, when })
          : t('inscricao.textoConfirmada', { title: event.title, when }))
      }
      actions={
        <>
          <Button variant="secondary" onClick={() => goTo(AGENDA_PATH)}>
            {t('inscricao.voltarAgenda')}
          </Button>
          <Button onClick={() => goTo(PARTICIPATIONS_PATH)}>{t('inscricao.verParticipacoes')}</Button>
        </>
      }
    />
  )
}

export default RegistrationDialog
