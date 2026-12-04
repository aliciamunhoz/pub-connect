import { useRef, useState } from 'react'
import { Calendar, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import KpiCard from '../../components/ui/KpiCard'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { EVENT_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventLocationName } from '../../data/agenda'
import {
  MOTIVOS_RECUSA,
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
import type { PedidoAprovacao } from '../../data/painelAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { linkTargetPath } from '../../routeTable'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import '../../components/home/Home.css'
import './HomePage.css'

const APPROVED: Record<PedidoAprovacao['kind'], (name: string) => string> = {
  evento: (name) => `Evento “${name}” aprovado e publicado`,
  grupo: (name) => `Grupo “${name}” aprovado`,
  permissao: (name) => `Permissão de organizador aprovada para ${name}`,
}

function AdminHomePage() {
  useDocumentTitle('Página inicial')
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const requestsTitle = useRef<HTMLHeadingElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<string[]>([])
  const [refusing, setRefusing] = useState<PedidoAprovacao | null>(null)
  const [reason, setReason] = useState(MOTIVOS_RECUSA[0].value)
  const [message, setMessage] = useState('')
  const [notify, setNotify] = useState(true)

  if (error) return <p className="home__empty">Não foi possível carregar os dados: {error}</p>
  if (!db || !sessionUser) return <p className="home__empty">A carregar…</p>

  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  const firstName = user.name.split(' ')[0]
  const kpis = kpisAdmin(db)
  const events = proximosEventosAdmin(db)
  const sent = ultimasEnviadas(db)
  const requests = pedidosAprovacao(db)
  const suggestions = sugestoesAdmin(db).filter((item) => !dismissed.includes(item.id))

  const approve = async (request: PedidoAprovacao) => {
    setBusy(request.id)
    try {
      await aprovarPedido(user.id, request)
      toast.success(APPROVED[request.kind](request.name))
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível aprovar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  const openRefuse = (request: PedidoAprovacao) => {
    setReason(MOTIVOS_RECUSA[0].value)
    setMessage('')
    setNotify(true)
    setRefusing(request)
  }

  const confirmRefuse = async () => {
    if (!refusing) return
    const request = refusing
    setBusy(request.id)
    try {
      const notified = await recusarPedido(user.id, request, { motivo: reason, mensagem: message, notificar: notify })
      setRefusing(null)
      toast.success(notified ? 'Pedido recusado. Quem o submeteu foi avisado.' : 'Pedido recusado.')
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível recusar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="home">
      <header className="home__header home__header--split">
        <div className="home__heading">
          <h1 className="home__title">
            {saudacao()}, {firstName}
          </h1>
          <p className="home__subtitle">Visão geral da plataforma UPB Connect</p>
        </div>
        <div className="home__actions">
          <Link to="/admin/notificacoes/nova" className="btn btn--secondary btn--md">
            Enviar notificação
          </Link>
          <Link to="/admin/oportunidades/nova" className="btn btn--primary btn--md">
            + Publicar oportunidade
          </Link>
        </div>
      </header>

      <section className="home__kpis" aria-label="Indicadores">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} note={kpi.note} />
        ))}
      </section>

      <div className="home__columns admin-home__columns">
        <Card as="section" className="home__card" aria-labelledby="admin-eventos">
          <div className="home__card-head">
            <h2 id="admin-eventos" className="home__card-title">
              Próximos eventos
            </h2>
            <Link to="/admin/eventos" className="home__link">
              Ver agenda
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="home__empty">Não há eventos agendados.</p>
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
              Últimas notificações enviadas
            </h2>
            <Link to="/admin/notificacoes" className="home__link">
              Ver todas
            </Link>
          </div>
          {sent.length === 0 ? (
            <p className="home__empty">Ainda não enviaste notificações.</p>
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
                        {joinMeta(broadcast.typeLabel, quandoEnviada(broadcast), `${broadcast.recipients.toLocaleString('pt-PT')} destinatários`)}
                      </span>
                    </div>
                    {recent && <Badge tone="accent">Nova</Badge>}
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
              Pedidos a aguardar aprovação
            </h2>
          </div>
          <p className="sr-only" role="status">
            {requests.length === 1 ? '1 pedido a aguardar aprovação' : `${requests.length} pedidos a aguardar aprovação`}
          </p>
          {requests.length === 0 ? (
            <p className="home__empty">Não há pedidos a aguardar aprovação.</p>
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
                      aria-label={`Recusar pedido: ${request.title}`}
                      onClick={() => openRefuse(request)}
                    >
                      Recusar
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy !== null}
                      aria-label={`Aprovar pedido: ${request.title}`}
                      onClick={() => approve(request)}
                    >
                      Aprovar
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
              Sugestões e alertas do sistema
            </h2>
          </div>
          {suggestions.length === 0 ? (
            <p className="home__empty">Sem sugestões de momento.</p>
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
                    aria-label={`Dispensar: ${suggestion.title}`}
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

      <Modal
        open={refusing !== null}
        onClose={() => setRefusing(null)}
        icon="!"
        title="Recusar pedido?"
        className="admin-home__modal"
        description="O pedido vai ser recusado e quem o submeteu será avisado. Indica o motivo para que possa corrigir o pedido e voltar a submetê-lo."
        actions={
          <>
            <Button variant="secondary" onClick={() => setRefusing(null)}>
              Cancelar
            </Button>
            <Button variant="danger" disabled={busy !== null} onClick={confirmRefuse}>
              Recusar pedido
            </Button>
          </>
        }
      >
        <div className="admin-home__modal-body">
          {refusing && <p className="admin-home__modal-target">{refusing.title}</p>}
          <Select
            label="Motivo"
            required
            options={MOTIVOS_RECUSA}
            value={reason}
            onChange={(change) => setReason(change.target.value)}
          />
          <Textarea
            label="Mensagem para quem fez o pedido (opcional)"
            rows={3}
            placeholder="Acrescenta mais detalhes ao pedido e volta a submetê-lo."
            value={message}
            onChange={(change) => setMessage(change.target.value)}
          />
          <Checkbox
            label="Avisar por email e na app"
            checked={notify}
            onChange={(change) => setNotify(change.target.checked)}
          />
        </div>
      </Modal>
    </div>
  )
}

export default AdminHomePage
