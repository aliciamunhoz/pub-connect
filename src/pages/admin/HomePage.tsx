import { useRef, useState } from 'react'
import { Calendar, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import KpiCard from '../../components/ui/KpiCard'
import { EVENT_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventLocationName } from '../../data/agenda'
import {
  aprovarPedido,
  enviadaRecente,
  kpisAdmin,
  pedidosAprovacao,
  proximosEventosAdmin,
  quandoEnviada,
  recusarPedido,
  saudacao,
  sugestoesAdmin,
  ultimasEnviadas,
} from '../../data/painelAdmin'
import type { PedidoAprovacao, Recusa } from '../../data/painelAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { broadcastTypeLabel } from '../../i18n/labels'
import type { MessageKey } from '../../i18n/translate'
import { linkTargetPath } from '../../routeTable'
import { formatDate, formatNumber, formatTime, joinMeta } from '../../utils/format'
import '../../components/home/Home.css'
import './HomePage.css'

/** Chave de tradução do toast depois de aprovar cada tipo de pedido (o nome entra no marcador `{name}`). */
const APPROVED: Record<PedidoAprovacao['kind'], MessageKey> = {
  evento: 'inicioAdmin.aprovadoEvento',
  grupo: 'inicioAdmin.aprovadoGrupo',
  permissao: 'inicioAdmin.aprovadaPermissao',
}

/** Painel do administrador: indicadores, pedidos por aprovar, próximos eventos, envios recentes e sugestões. */
function AdminHomePage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('menu.paginaInicial'))
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const requestsTitle = useRef<HTMLHeadingElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<string[]>([])
  const [refusing, setRefusing] = useState<PedidoAprovacao | null>(null)

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="home__empty">{t('comum.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="home__empty">{t('comum.aCarregar')}</p>

  // Usa os dados atuais do utilizador (o nome pode ter mudado no perfil).
  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  const firstName = user.name.split(' ')[0]
  const kpis = kpisAdmin(db)
  const events = proximosEventosAdmin(db)
  const sent = ultimasEnviadas(db)
  const requests = pedidosAprovacao(db)
  // Esconde as sugestões dispensadas nesta visita.
  const suggestions = sugestoesAdmin(db).filter((item) => !dismissed.includes(item.id))

  const approve = async (request: PedidoAprovacao) => {
    setBusy(request.id)
    try {
      await aprovarPedido(user.id, request)
      toast.success(t(APPROVED[request.kind], { name: request.name }))
      // Devolve o foco ao título da lista, porque o botão clicado desapareceu.
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('inicioAdmin.erroAprovar'))
    } finally {
      setBusy(null)
    }
  }

  const confirmRefuse = async (recusa: Recusa) => {
    if (!refusing) return
    // Guarda o pedido antes de fechar o modal.
    const request = refusing
    setBusy(request.id)
    try {
      const notified = await recusarPedido(user.id, request, recusa)
      setRefusing(null)
      toast.success(notified ? t('inicioAdmin.recusadoAvisado') : t('inicioAdmin.recusado'))
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('inicioAdmin.erroRecusar'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="home">
      <header className="home__header home__header--split">
        <div className="home__heading">
          <h1 className="home__title">{t('inicioAdmin.saudacao', { greeting: saudacao(), name: firstName })}</h1>
          <p className="home__subtitle">{t('inicioAdmin.subtitulo')}</p>
        </div>
        <div className="home__actions">
          <Link to="/admin/notificacoes/nova" className="btn btn--secondary btn--md">
            {t('inicioAdmin.enviarNotificacao')}
          </Link>
          <Link to="/admin/oportunidades/nova" className="btn btn--primary btn--md">
            {t('inicioAdmin.publicarOportunidade')}
          </Link>
        </div>
      </header>

      <section className="home__kpis" aria-label={t('comum.indicadores')}>
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} note={kpi.note} />
        ))}
      </section>

      <div className="home__columns admin-home__columns">
        <Card as="section" className="home__card" aria-labelledby="admin-eventos">
          <div className="home__card-head">
            <h2 id="admin-eventos" className="home__card-title">
              {t('inicioAdmin.proximosEventos')}
            </h2>
            <Link to="/admin/eventos" className="home__link">
              {t('comum.verAgenda')}
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="home__empty">{t('inicioAdmin.semEventos')}</p>
          ) : (
            <ul className="home__list">
              {events.map((event) => (
                <li key={event.id} className="home__item">
                  <span className="home__item-icon" aria-hidden="true">
                    <Calendar size={22} strokeWidth={2} />
                  </span>
                  <div className="home__item-text">
                    <Link to={`/admin/eventos/${encodeURIComponent(event.id)}`} className="home__item-title">
                      {event.title}
                    </Link>
                    <span className="home__item-meta">
                      {joinMeta(formatDate(event.date), formatTime(event.date), eventLocationName(db, event))}
                    </span>
                  </div>
                  <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card as="section" className="home__card" aria-labelledby="admin-enviadas">
          <div className="home__card-head">
            <h2 id="admin-enviadas" className="home__card-title">
              {t('inicioAdmin.enviadas')}
            </h2>
            <Link to="/admin/notificacoes" className="home__link">
              {t('comum.verTodas')}
            </Link>
          </div>
          {sent.length === 0 ? (
            <p className="home__empty">{t('inicioAdmin.semEnviadas')}</p>
          ) : (
            <ul className="home__list">
              {sent.map((broadcast) => {
                const recent = enviadaRecente(broadcast)
                return (
                  <li key={broadcast.id} className="home__item home__item--notification">
                    <span
                      className={['home__dot', recent ? 'home__dot--unread' : null].filter(Boolean).join(' ')}
                      aria-hidden="true"
                    />
                    <div className="home__item-text">
                      {broadcast.link ? (
                        <Link to={linkTargetPath('admin', broadcast.link)} className="home__item-title">
                          {broadcast.title}
                        </Link>
                      ) : (
                        <span className="home__item-title">{broadcast.title}</span>
                      )}
                      <span className="home__item-meta">
                        {joinMeta(
                          broadcastTypeLabel(broadcast),
                          quandoEnviada(broadcast),
                          t('inicioAdmin.destinatarios', { count: formatNumber(broadcast.recipients) }),
                        )}
                      </span>
                    </div>
                    {recent && <Badge tone="accent">{t('comum.nova')}</Badge>}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="home__columns admin-home__columns">
        <Card as="section" className="home__card" aria-labelledby="admin-pedidos">
          <div className="home__card-head">
            <h2 id="admin-pedidos" ref={requestsTitle} tabIndex={-1} className="home__card-title admin-home__focus">
              {t('inicioAdmin.pedidos')}
            </h2>
          </div>
          <p className="sr-only" role="status">
            {tc(requests.length, 'inicioAdmin.pedidos.um', 'inicioAdmin.pedidos.varios')}
          </p>
          {requests.length === 0 ? (
            <p className="home__empty">{t('inicioAdmin.semPedidos')}</p>
          ) : (
            <ul className="home__list">
              {requests.map((request) => (
                <li key={request.id} className="home__item admin-home__request">
                  <div className="home__item-text">
                    <span className="home__item-title">{request.title}</span>
                    <span className="home__item-meta">{request.meta}</span>
                  </div>
                  <div className="admin-home__request-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy !== null}
                      aria-label={t('inicioAdmin.recusarPedido', { title: request.title })}
                      onClick={() => setRefusing(request)}
                    >
                      {t('inicioAdmin.recusar')}
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy !== null}
                      aria-label={t('inicioAdmin.aprovarPedido', { title: request.title })}
                      onClick={() => approve(request)}
                    >
                      {t('inicioAdmin.aprovar')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card as="section" className="home__card" aria-labelledby="admin-sugestoes">
          <div className="home__card-head">
            <h2 id="admin-sugestoes" className="home__card-title">
              {t('inicioAdmin.sugestoes')}
            </h2>
          </div>
          {suggestions.length === 0 ? (
            <p className="home__empty">{t('comum.semSugestoes')}</p>
          ) : (
            <ul className="home__list">
              {suggestions.map((suggestion) => (
                <li key={suggestion.id} className="home__item admin-home__suggestion">
                  <div className="home__item-text">
                    <span className="home__item-title admin-home__wrap">{suggestion.title}</span>
                    <span className="home__item-meta">{suggestion.meta}</span>
                  </div>
                  <Link to={suggestion.to} className="admin-home__action">
                    {suggestion.action}
                  </Link>
                  <button
                    type="button"
                    className="admin-home__dismiss"
                    aria-label={t('inicioAdmin.dispensar', { title: suggestion.title })}
                    onClick={() => setDismissed((current) => [...current, suggestion.id])}
                  >
                    <X size={14} strokeWidth={2.25} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <RefuseRequestModal
        target={refusing?.title ?? null}
        busy={busy !== null}
        onClose={() => setRefusing(null)}
        onConfirm={confirmRefuse}
      />
    </div>
  )
}

export default AdminHomePage
