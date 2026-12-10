import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import CancelEventModal from '../../components/events/CancelEventModal'
import type { CancelOptions } from '../../components/events/CancelEventModal'
import EventDetailView from '../../components/events/EventDetailView'
import ShareEventCard from '../../components/events/ShareEventCard'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { EVENT_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aprovarEvento } from '../../data/admin'
import { occupancy } from '../../data/agenda'
import { adminEventPath } from '../../data/eventosAdmin'
import { cancelarEvento, contagemDoEvento } from '../../data/eventosNucleo'
import { pedidosAprovacao, recusarPedido } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatRelative } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'

/** Escolhe o texto no singular ou no plural. */
function plural(count: number, one: string, many: string) {
  // `{n}` é substituído pelo número no plural.
  return count === 1 ? one : many.replace('{n}', String(count))
}

/** Detalhe de um evento para o administrador, com aprovação, edição e participantes. */
function AdminEventDetailPage() {
  const { eventId = '' } = useParams()
  const { user } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [refusing, setRefusing] = useState(false)
  // Rascunhos são privados do organizador: o administrador vê 404.
  const event = db?.events.find((item) => item.id === eventId && item.status !== 'rascunho') ?? null
  useDocumentTitle(event?.title ?? (db ? 'Página não encontrada' : 'Detalhe do evento'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="event-detail__muted">Não foi possível carregar o evento: {error}</p>
  if (!db || !user) return <p className="event-detail__muted">A carregar…</p>
  if (!event) return <NotFoundPage />

  const status = EVENT_STATUS[event.status]
  const counts = contagemDoEvento(db, event.id)
  // Pessoas a avisar se o evento for cancelado (as em lista de espera contam à parte).
  const inscritos = counts.confirmados + counts.pendentes
  // Pedido de aprovação pendente deste evento, se existir.
  const request = pedidosAprovacao(db).find((item) => item.id === `evento:${event.id}`)

  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      return true
    } catch (err) {
      toast.info(err instanceof Error ? err.message : failure)
      return false
    } finally {
      setBusy(false)
    }
  }

  const confirmCancel = async (reason: string, options: CancelOptions) => {
    setBusy(true)
    try {
      const count = await cancelarEvento(user.id, event.id, reason, options)
      setCancelOpen(false)
      toast.success(
        count > 0
          ? `Evento cancelado. ${plural(count, '1 pessoa foi avisada.', '{n} pessoas foram avisadas.')}`
          : 'Evento cancelado',
      )
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível cancelar o evento.')
    } finally {
      setBusy(false)
    }
  }

  const confirmRefuse = async (recusa: Recusa) => {
    if (!request) return
    const done = await run(() => recusarPedido(user.id, request, recusa), 'Evento recusado e devolvido ao organizador', 'Não foi possível recusar o evento.')
    if (!done) return
    setRefusing(false)
    // O evento recusado sai da lista; volta aos pendentes.
    navigate('/admin/eventos?estado=pendentes', { replace: true })
  }

  return (
    <EventDetailView
      db={db}
      event={event}
      back={{ to: '/admin/eventos', label: 'Eventos' }}
      mapBase="/admin/mapa"
      statusBadge={<Badge tone={status.tone}>{status.label}</Badge>}
      aside={
        <>
          {event.status === 'pendente' && (
            <Card as="section" aria-labelledby="evento-aprovacao">
              <h2 id="evento-aprovacao" className="event-detail__card-title">
                A aguardar aprovação
              </h2>
              <p className="event-detail__muted">
                Submetido por {event.organizer}
                {event.submittedAt ? ` ${formatRelative(event.submittedAt)}` : ''}. Ao aprovar, o evento é publicado na
                Agenda Académica e as inscrições abrem.
              </p>
              <Button
                className="event-detail__button"
                disabled={busy}
                onClick={() =>
                  run(
                    () => aprovarEvento(user.id, event.id),
                    `Evento “${event.title}” aprovado e publicado na agenda`,
                    'Não foi possível aprovar o evento.',
                  )
                }
              >
                Aprovar evento
              </Button>
              {request && (
                <Button variant="secondary" className="event-detail__button" disabled={busy} onClick={() => setRefusing(true)}>
                  Recusar
                </Button>
              )}
            </Card>
          )}

          <Card as="section" aria-labelledby="evento-inscricoes">
            <h2 id="evento-inscricoes" className="event-detail__card-title">
              Inscrições
            </h2>
            {event.capacity === null ? (
              <p className="event-detail__strong">Entrada livre</p>
            ) : (
              <>
                <p className="event-detail__strong" id="evento-vagas">
                  {event.capacityUnit === 'equipas' ? 'Equipas inscritas' : 'Vagas ocupadas'}: {event.registered ?? 0}/
                  {event.capacity}
                </p>
                <div
                  className="event-detail__progress"
                  role="progressbar"
                  aria-labelledby="evento-vagas"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={occupancy(event)}
                >
                  <span style={{ width: `${occupancy(event)}%` }} />
                </div>
              </>
            )}
            <dl className="event-detail__stats">
              <div>
                <dt>Inscritos</dt>
                <dd>{event.registered ?? 0}</dd>
              </div>
              <div>
                <dt>Por validar</dt>
                <dd>{event.pendingValidation}</dd>
              </div>
              <div>
                <dt>Lista de espera</dt>
                <dd>{event.waitlist}</dd>
              </div>
            </dl>
            {event.status !== 'pendente' && (
              <Link to={adminEventPath(event.id, 'participantes')} className="btn btn--primary btn--md event-detail__button">
                Ver participantes
              </Link>
            )}
            {event.status === 'publicado' && (
              <>
                <Link to={adminEventPath(event.id, 'editar')} className="btn btn--secondary btn--md event-detail__button">
                  Editar evento
                </Link>
                <Button variant="link" className="event-detail__button" onClick={() => setCancelOpen(true)}>
                  Cancelar evento
                </Button>
              </>
            )}
            {event.status === 'cancelado' && (
              <p className="event-detail__notice">Este evento foi cancelado e já não aparece na Agenda Académica.</p>
            )}
          </Card>

          {event.status === 'publicado' && <ShareEventCard event={event} />}
        </>
      }
    >
      <CancelEventModal
        event={event}
        open={cancelOpen}
        inscritos={inscritos}
        listaEspera={counts.listaEspera}
        busy={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={confirmCancel}
      />
      <RefuseRequestModal
        target={refusing && request ? request.title : null}
        busy={busy}
        onClose={() => setRefusing(false)}
        onConfirm={confirmRefuse}
      />
    </EventDetailView>
  )
}

export default AdminEventDetailPage
