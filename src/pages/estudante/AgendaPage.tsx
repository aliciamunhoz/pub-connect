import AgendaView from '../../components/events/AgendaView'
import RegistrationDialog from '../../components/events/RegistrationDialog'
import { useEventRegistration } from '../../components/events/useEventRegistration'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import { REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { isFull } from '../../data/agenda'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentEventPath } from '../../routeTable'
import type { RegistrationStatus } from '../../types'

/** Estados que contam como inscrição ativa (o botão mostra "Inscrito"). */
const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

/** Agenda académica do estudante, com inscrição direta a partir da lista. */
function AgendaPage() {
  useDocumentTitle('Agenda Académica')
  const { user } = useSession()
  const { db, error } = useDb()
  const registration = useEventRegistration(user?.id)

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="agenda__empty">Não foi possível carregar a agenda: {error}</p>
  if (!db || !user) return <p className="agenda__empty">A carregar…</p>

  // Inscrições ativas do estudante por evento, para cada cartão mostrar o estado em vez do botão.
  const registrations = new Map(
    db.registrations
      .filter((item) => item.userId === user.id && ACTIVE_STATUSES.includes(item.status))
      .map((item) => [item.eventId, item]),
  )

  return (
    <AgendaView
      db={db}
      subtitle="Workshops, palestras, jornadas, feiras de emprego, cultura e desporto"
      eventHref={studentEventPath}
      renderAction={(event) => {
        const current = registrations.get(event.id)
        if (current) {
          return <Badge tone={REGISTRATION_STATUS[current.status].tone}>{registrationLabel(current.status)}</Badge>
        }
        const full = isFull(event)
        return (
          <Button
            variant={full ? 'secondary' : 'primary'}
            size="sm"
            disabled={registration.busyId === event.id}
            aria-label={`${full ? 'Entrar na lista de espera de' : 'Inscrever-me em'} ${event.title}`}
            onClick={() => registration.register(event)}
          >
            {full ? 'Lista de espera' : 'Inscrever-me'}
          </Button>
        )
      }}
    >
      <RegistrationDialog result={registration.result} onClose={registration.close} />
    </AgendaView>
  )
}

export default AgendaPage
