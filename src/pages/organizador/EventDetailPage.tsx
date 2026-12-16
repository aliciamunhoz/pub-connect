import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EventDetailView from '../../components/events/EventDetailView'
import ShareEventCard from '../../components/events/ShareEventCard'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { EVENT_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { occupancy } from '../../data/agenda'
import { enviarLembrete, isOwnEvent } from '../../data/organizador'
import { eventoParaOrganizador } from '../../data/painelOrganizador'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import NotFoundPage from '../NotFoundPage'

/** Detalhe de um evento para o organizador, com atalhos de gestão nos seus eventos. */
function OrganizerEventDetailPage() {
  const { eventId = '' } = useParams()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [sending, setSending] = useState(false)
  const { t, tc } = useLanguage()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  // Eventos de outros só aparecem se forem públicos; os próprios em qualquer estado.
  const event = db && user ? eventoParaOrganizador(db, user, eventId) : null
  useDocumentTitle(event?.title ?? (db ? t('detalheEvento.naoEncontrada') : t('detalheEvento.titulo')))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="event-detail__muted">{t('detalheEvento.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="event-detail__muted">{t('comum.aCarregar')}</p>
  if (!event) return <NotFoundPage />

  // Só o autor vê as ações de gestão (editar, participantes, lembrete).
  const own = isOwnEvent(user, event)
  const base = `/organizador/eventos/${encodeURIComponent(event.id)}`
  const status = EVENT_STATUS[event.status]

  const sendReminder = async () => {
    setSending(true)
    try {
      const count = await enviarLembrete(user.id, event.id)
      // O lembrete só vai para inscritos confirmados.
      if (count === 0) toast.info(t('eventoOrg.semInscritos'))
      else toast.success(tc(count, 'eventoOrg.lembrete.um', 'eventoOrg.lembrete.varios'))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('eventoOrg.erroLembrete'))
    } finally {
      setSending(false)
    }
  }

  return (
    <EventDetailView
      db={db}
      event={event}
      back={{ to: '/organizador/agenda', label: t('detalheEvento.voltarAgenda') }}
      mapBase="/organizador/mapa"
      statusBadge={<Badge tone={status.tone}>{status.label}</Badge>}
      aside={
        <>
          <Card as="section" aria-labelledby="evento-inscricoes">
            <h2 id="evento-inscricoes" className="event-detail__card-title">
              {t('adminEvento.inscricoes')}
            </h2>
            {event.capacity === null ? (
              <p className="event-detail__strong">{t('evento.entradaLivre')}</p>
            ) : (
              <>
                <p className="event-detail__strong" id="evento-vagas">
                  {t(event.capacityUnit === 'equipas' ? 'adminEvento.equipasInscritas' : 'detalheEvento.vagasOcupadas', {
                    registered: event.registered ?? 0,
                    capacity: event.capacity,
                  })}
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
                <dt>{t('adminEvento.inscritos')}</dt>
                <dd>{event.registered ?? 0}</dd>
              </div>
              <div>
                <dt>{t('adminEvento.porValidar')}</dt>
                <dd>{event.pendingValidation}</dd>
              </div>
              <div>
                <dt>{t('adminEvento.listaEspera')}</dt>
                <dd>{event.waitlist}</dd>
              </div>
            </dl>
            {own ? (
              <>
                <Link to={`${base}/participantes`} className="btn btn--primary btn--md event-detail__button">
                  {t('sugestaoOrganizador.gerirParticipantes')}
                </Link>
                <Link to={`${base}/editar`} className="btn btn--secondary btn--md event-detail__button">
                  {t('adminEventos.editarEvento')}
                </Link>
                {event.status === 'publicado' && (
                  <Button variant="link" className="event-detail__button" disabled={sending} onClick={sendReminder}>
                    {t('eventoOrg.enviarLembrete')}
                  </Button>
                )}
              </>
            ) : (
              <p className="event-detail__notice">
                {t('eventoOrg.organizadoPor', { organizer: event.organizer })}
              </p>
            )}
          </Card>

          {event.status === 'publicado' && <ShareEventCard event={event} />}
        </>
      }
    />
  )
}

export default OrganizerEventDetailPage
