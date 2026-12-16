import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import EventRow from '../../components/events/EventRow'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import Tabs from '../../components/ui/Tabs'
import { REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { cancelarInscricao, confirmarPresenca } from '../../data/estudante'
import { participacoesDe } from '../../data/participacoes'
import type { Participacao } from '../../data/participacoes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { TranslateFn } from '../../i18n/translate'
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

/** Linha secundária de uma participação passada; recebe o `t` do idioma atual. */
function historyMeta({ registration, event }: Participacao, t: TranslateFn) {
  const date = formatDate(event.date)
  // O motivo mais importante ganha: inscrição cancelada ou recusada, evento cancelado, presença.
  if (registration.status === 'cancelada') return joinMeta(date, t('participacoes.inscricaoCancelada'))
  if (registration.status === 'recusada') return joinMeta(date, t('participacoes.inscricaoRecusada'))
  if (event.status === 'cancelado') return joinMeta(date, t('participacoes.eventoCancelado'))
  if (registration.attendance === 'presente') return joinMeta(date, t('participacoes.presencaConfirmada'))
  return joinMeta(date, t('participacoes.semPresenca'))
}

/** Participações do estudante: próximas, histórico e certificados. */
function ParticipationsPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('menu.participacoes'))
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
  if (error) return <p className="participations__empty">{t('participacoes.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="participations__empty">{t('comum.aCarregar')}</p>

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
      toast.success(t('participacoes.presencaConfirmada'))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('participacoes.erroPresenca'))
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
      toast.success(t('participacoes.canceladaVaga'))
    } catch (err) {
      setToCancel(null)
      toast.info(err instanceof Error ? err.message : t('participacoes.erroCancelar'))
    } finally {
      setBusy(null)
    }
  }

  const renderUpcoming = () =>
    proximas.length === 0 ? (
      <div className="participations__empty-state">
        <p className="participations__empty">{t('participacoes.semProximas')}</p>
        <Button variant="secondary" size="sm" onClick={() => navigate('/estudante/agenda')}>
          {t('participacoes.explorarAgenda')}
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
                event.location ?? t('comum.localADefinir'),
                item === nextToConfirm && t('participacoes.checkIn'),
              )}
            >
              <Badge tone={REGISTRATION_STATUS[registration.status].tone}>{registrationLabel(registration.status)}</Badge>
              {registration.status === 'confirmada' &&
                (confirmed ? (
                  <Badge tone="accent">{t('participacoes.presencaConfirmada')}</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant={item === nextToConfirm ? 'primary' : 'secondary'}
                    disabled={busy === event.id}
                    aria-label={t('participacoes.confirmarPresencaEm', { title: event.title })}
                    onClick={() => confirmPresence(event.id)}
                  >
                    {t('participacoes.confirmarPresenca')}
                  </Button>
                ))}
              <button
                type="button"
                className="event-row__link-button"
                aria-label={t('participacoes.cancelarInscricaoEm', { title: event.title })}
                onClick={() => setToCancel(item)}
              >
                {t('participacoes.cancelarInscricao')}
              </button>
            </EventRow>
          )
        })}
      </ul>
    )

  const renderHistory = () =>
    historico.length === 0 ? (
      <p className="participations__empty">{t('participacoes.semHistorico')}</p>
    ) : (
      <ul className="participations__list">
        {historico.map((item) => {
          const { registration, event } = item
          const attended = registration.attendance === 'presente' && registration.status === 'confirmada'
          return (
            <EventRow key={registration.id} title={event.title} href={studentEventPath(event.id)} meta={historyMeta(item, t)}>
              {attended && registration.certificate?.status === 'valido' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={t('participacoes.verCertificadoDe', { title: event.title })}
                  onClick={() => navigate(certificatePath(registration.id))}
                >
                  {t('participacoes.verCertificado')}
                </Button>
              ) : attended && event.certificate && !registration.certificate ? (
                <Badge tone="warning">{t('participacoes.emEmissao')}</Badge>
              ) : registration.status === 'confirmada' && event.status !== 'cancelado' ? (
                <Badge tone="danger">{t('participacoes.semCertificado')}</Badge>
              ) : null}
            </EventRow>
          )
        })}
      </ul>
    )

  const renderCertificates = () =>
    certificados.length === 0 ? (
      <p className="participations__empty">{t('participacoes.semCertificados')}</p>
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
                certificate.durationHours ? t('participacoes.horas', { count: certificate.durationHours }) : null,
                t('participacoes.codigo', { code: certificate.code }),
              )}
            >
              {certificate.status === 'valido' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={t('participacoes.verCertificadoDe', { title: event.title })}
                  onClick={() => navigate(certificatePath(registration.id))}
                >
                  {t('participacoes.verCertificado')}
                </Button>
              ) : (
                <Badge tone="danger">{t('participacoes.revogado')}</Badge>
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
        <h1 className="participations__title">{t('participacoes.titulo')}</h1>
        <p className="participations__subtitle">{t('participacoes.subtitulo')}</p>
      </header>

      <Tabs
        label={t('participacoes.separadores')}
        value={tab}
        onChange={changeTab}
        items={[
          { value: 'proximas', label: t('participacoes.proximas'), count: proximas.length },
          { value: 'historico', label: t('participacoes.historico'), count: historico.length },
          { value: 'certificados', label: t('participacoes.certificados'), count: certificados.length },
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
        title={t('participacoes.cancelarTitulo')}
        description={
          toCancel &&
          (waitlisted
            ? t('participacoes.sairEspera', { title: toCancel.event.title, date: formatDate(toCancel.event.date) })
            : t('participacoes.perderVaga', { title: toCancel.event.title, date: formatDate(toCancel.event.date) }))
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setToCancel(null)}>
              {t('participacoes.manter')}
            </Button>
            <Button disabled={!!toCancel && busy === toCancel.event.id} onClick={cancel}>
              {t('participacoes.simCancelar')}
            </Button>
          </>
        }
      />
    </div>
  )
}

export default ParticipationsPage
