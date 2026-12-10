import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import EventRow from '../../components/events/EventRow'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import Tabs from '../../components/ui/Tabs'
import { REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { cancelarInscricao, confirmarPresenca } from '../../data/estudante'
import { participacoesDe } from '../../data/participacoes'
import type { Participacao } from '../../data/participacoes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentEventPath } from '../../routeTable'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './ParticipationsPage.css'

/** Separadores da página de participações. */
type TabValue = 'proximas' | 'historico' | 'certificados'

/** Valores válidos do separador no URL. */
const TAB_VALUES: TabValue[] = ['proximas', 'historico', 'certificados']

/** Valida o separador lido do URL. */
function isTab(value: string | null): value is TabValue {
  return TAB_VALUES.includes(value as TabValue)
}

/** Caminho da página de um certificado. */
function certificatePath(registrationId: string) {
  return `/estudante/participacoes/${encodeURIComponent(registrationId)}/certificado`
}

/** Linha secundária de uma participação passada. */
function historyMeta({ registration, event }: Participacao) {
  const date = formatDate(event.date)
  // O motivo mais importante ganha: inscrição cancelada ou recusada, evento cancelado, presença.
  if (registration.status === 'cancelada') return joinMeta(date, 'Inscrição cancelada')
  if (registration.status === 'recusada') return joinMeta(date, 'Inscrição recusada')
  if (event.status === 'cancelado') return joinMeta(date, 'Evento cancelado')
  if (registration.attendance === 'presente') return joinMeta(date, 'Presença confirmada')
  return joinMeta(date, 'Sem presença registada')
}

/** Participações do estudante: próximas, histórico e certificados. */
function ParticipationsPage() {
  useDocumentTitle('As Minhas Participações')
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)
  const [toCancel, setToCancel] = useState<Participacao | null>(null)

  const tabParam = params.get('separador')
  const tab: TabValue = isTab(tabParam) ? tabParam : 'proximas'

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="participations__empty">Não foi possível carregar as participações: {error}</p>
  if (!db || !user) return <p className="participations__empty">A carregar…</p>

  const { proximas, historico, certificados } = participacoesDe(db, user.id)
  // Próximo evento confirmado em que o estudante ainda não confirmou que vai.
  const nextToConfirm = proximas.find(
    ({ registration }) => registration.status === 'confirmada' && !registration.presenceConfirmedAt,
  )

  const changeTab = (value: string) => {
    const next = new URLSearchParams(params)
    // O separador por defeito não fica no URL.
    if (value === 'proximas') next.delete('separador')
    else next.set('separador', value)
    setParams(next, { replace: true })
  }

  const confirmPresence = async (eventId: string) => {
    setBusy(eventId)
    try {
      await confirmarPresenca(user.id, eventId)
      toast.success('Presença confirmada')
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível confirmar a presença.')
    } finally {
      setBusy(null)
    }
  }

  const cancel = async () => {
    if (!toCancel) return
    const { event } = toCancel
    setBusy(event.id)
    try {
      // Cancelar liberta a vaga, ou o lugar na lista de espera.
      await cancelarInscricao(user.id, event.id)
      setToCancel(null)
      toast.success('Inscrição cancelada — a vaga foi libertada')
    } catch (err) {
      setToCancel(null)
      toast.info(err instanceof Error ? err.message : 'Não foi possível cancelar a inscrição.')
    } finally {
      setBusy(null)
    }
  }

  const renderUpcoming = () =>
    proximas.length === 0 ? (
      <div className="participations__empty-state">
        <p className="participations__empty">Ainda não tens inscrições em eventos futuros.</p>
        <Button variant="secondary" size="sm" onClick={() => navigate('/estudante/agenda')}>
          Explorar agenda
        </Button>
      </div>
    ) : (
      <ul className="participations__list">
        {proximas.map((item) => {
          const { registration, event } = item
          const confirmed = !!registration.presenceConfirmedAt
          return (
            <EventRow
              key={registration.id}
              title={event.title}
              href={studentEventPath(event.id)}
              meta={joinMeta(
                formatDate(event.date),
                formatTime(event.date),
                event.location ?? 'Local a definir',
                item === nextToConfirm && 'check-in disponível no dia',
              )}
            >
              <Badge tone={REGISTRATION_STATUS[registration.status].tone}>{registrationLabel(registration.status)}</Badge>
              {registration.status === 'confirmada' &&
                (confirmed ? (
                  <Badge tone="accent">Presença confirmada</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant={item === nextToConfirm ? 'primary' : 'secondary'}
                    disabled={busy === event.id}
                    aria-label={`Confirmar presença em ${event.title}`}
                    onClick={() => confirmPresence(event.id)}
                  >
                    Confirmar presença
                  </Button>
                ))}
              <button
                type="button"
                className="event-row__link-button"
                aria-label={`Cancelar inscrição em ${event.title}`}
                onClick={() => setToCancel(item)}
              >
                Cancelar inscrição
              </button>
            </EventRow>
          )
        })}
      </ul>
    )

  const renderHistory = () =>
    historico.length === 0 ? (
      <p className="participations__empty">Ainda não participaste em nenhum evento.</p>
    ) : (
      <ul className="participations__list">
        {historico.map((item) => {
          const { registration, event } = item
          const attended = registration.attendance === 'presente' && registration.status === 'confirmada'
          return (
            <EventRow key={registration.id} title={event.title} href={studentEventPath(event.id)} meta={historyMeta(item)}>
              {attended && registration.certificate?.status === 'valido' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Ver certificado de ${event.title}`}
                  onClick={() => navigate(certificatePath(registration.id))}
                >
                  Ver certificado
                </Button>
              ) : attended && event.certificate && !registration.certificate ? (
                <Badge tone="warning">Certificado em emissão</Badge>
              ) : registration.status === 'confirmada' && event.status !== 'cancelado' ? (
                <Badge tone="danger">Sem certificado</Badge>
              ) : null}
            </EventRow>
          )
        })}
      </ul>
    )

  const renderCertificates = () =>
    certificados.length === 0 ? (
      <p className="participations__empty">
        Ainda não tens certificados. Recebes um certificado quando a tua presença é registada num evento que o inclua.
      </p>
    ) : (
      <ul className="participations__list">
        {certificados.map(({ registration, event }) => {
          const certificate = registration.certificate
          if (!certificate) return null
          return (
            <EventRow
              key={registration.id}
              title={event.title}
              href={studentEventPath(event.id)}
              meta={joinMeta(
                formatDate(event.date),
                certificate.durationHours ? `${certificate.durationHours} h` : null,
                `Código ${certificate.code}`,
              )}
            >
              {certificate.status === 'valido' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Ver certificado de ${event.title}`}
                  onClick={() => navigate(certificatePath(registration.id))}
                >
                  Ver certificado
                </Button>
              ) : (
                <Badge tone="danger">Revogado</Badge>
              )}
            </EventRow>
          )
        })}
      </ul>
    )

  const waitlisted = toCancel?.registration.status === 'lista-espera'

  return (
    <div className="participations">
      <header className="participations__header">
        <h1 className="participations__title">As minhas participações</h1>
        <p className="participations__subtitle">Inscrições, presenças e certificados</p>
      </header>

      <Tabs
        label="Participações"
        value={tab}
        onChange={changeTab}
        items={[
          { value: 'proximas', label: 'Próximas', count: proximas.length },
          { value: 'historico', label: 'Histórico', count: historico.length },
          { value: 'certificados', label: 'Certificados', count: certificados.length },
        ]}
      >
        <Card className="participations__card">
          {tab === 'proximas' && renderUpcoming()}
          {tab === 'historico' && renderHistory()}
          {tab === 'certificados' && renderCertificates()}
        </Card>
      </Tabs>

      <Modal
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        icon="!"
        title="Cancelar inscrição?"
        description={
          toCancel &&
          (waitlisted
            ? `Vais sair da lista de espera de “${toCancel.event.title}” (${formatDate(toCancel.event.date)}).`
            : `Vais perder a tua vaga em “${toCancel.event.title}” (${formatDate(toCancel.event.date)}). Para voltar a participar terás de te inscrever novamente, se ainda houver vagas.`)
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setToCancel(null)}>
              Manter inscrição
            </Button>
            <Button disabled={!!toCancel && busy === toCancel.event.id} onClick={cancel}>
              Sim, cancelar inscrição
            </Button>
          </>
        }
      />
    </div>
  )
}

export default ParticipationsPage
