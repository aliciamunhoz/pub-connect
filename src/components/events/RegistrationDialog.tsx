import { Clock } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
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
  const event = result?.event
  const waitlisted = result?.status === 'lista-espera'
  const when = event ? `${formatDate(event.date)} às ${formatTime(event.date)}` : ''
  const where = event?.location ? `, ${event.location}` : ''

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
      title={waitlisted ? 'Ficaste em lista de espera' : 'Inscrição confirmada!'}
      description={
        event &&
        (waitlisted
          ? `O evento “${event.title}” (${when}${where}) está cheio. Avisamos-te assim que abrir uma vaga.`
          : `A tua inscrição em “${event.title}” está confirmada — ${when}${where}. Vais receber um lembrete 24 h antes.`)
      }
      actions={
        <>
          <Button variant="secondary" onClick={() => goTo(AGENDA_PATH)}>
            Voltar à agenda
          </Button>
          <Button onClick={() => goTo(PARTICIPATIONS_PATH)}>Ver as minhas participações</Button>
        </>
      }
    />
  )
}

export default RegistrationDialog
