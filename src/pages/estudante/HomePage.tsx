import { useState } from 'react'
import { Calendar } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import { REGISTRATION_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aderirGrupo, inscrever, marcarNotificacaoLida } from '../../data/estudante'
import { proximosEventos, sugestoesPara, ultimasNotificacoes } from '../../data/paginaInicial'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { linkTargetPath } from '../../routeTable'
import type { AppNotification, RegistrationStatus } from '../../types'
import { formatDate, formatRelative, formatShortDate, formatTime, joinMeta } from '../../utils/format'
import './HomePage.css'

const HOME_STATUS_LABELS: Partial<Record<RegistrationStatus, string>> = {
  pendente: 'A aguardar validação',
}

function HomePage() {
  useDocumentTitle('Página inicial')
  const navigate = useNavigate()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [busy, setBusy] = useState<string | null>(null)

  if (error) return <p className="home__empty">Não foi possível carregar os dados: {error}</p>
  if (!db || !sessionUser) return <p className="home__empty">A carregar…</p>

  const userId = sessionUser.id
  const user = db.users.find((item) => item.id === userId) ?? sessionUser
  const firstName = user.name.split(' ')[0]
  const subtitle = user.role === 'estudante' ? joinMeta(user.course, `${user.year}.º ano`) : user.roleLabel
  const upcoming = proximosEventos(db, userId)
  const notifications = ultimasNotificacoes(db, userId)
  const suggestions = sugestoesPara(db, userId)
  const hasInterests = (user.interests?.length ?? 0) > 0
  const hasSuggestions = !!(suggestions.event || suggestions.group || suggestions.opportunity)

  const run = async (key: string, action: () => Promise<string>) => {
    setBusy(key)
    try {
      toast.success(await action())
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível concluir a ação.')
    } finally {
      setBusy(null)
    }
  }

  const register = (eventId: string, title: string) =>
    run(`event:${eventId}`, async () => {
      const registration = await inscrever(userId, eventId)
      return registration.status === 'lista-espera'
        ? `Ficaste em lista de espera para ${title}`
        : `Inscrição confirmada em ${title}`
    })

  const join = (groupId: string) =>
    run(`group:${groupId}`, async () => {
      const { group, result } = await aderirGrupo(userId, groupId)
      return result === 'membro' ? `Aderiste ao grupo ${group.name}` : `Pedido de adesão enviado a ${group.name}`
    })

  const openNotification = (notification: AppNotification) => {
    if (!notification.read) marcarNotificacaoLida(userId, notification.id).catch(() => undefined)
    navigate(notification.link ? linkTargetPath(user.role, notification.link) : '/estudante/notificacoes')
  }

  return (
    <div className="home">
      <header className="home__header">
        <h1 className="home__title">Olá, {firstName}</h1>
        <p className="home__subtitle">{subtitle}</p>
      </header>

      <div className="home__columns">
        <Card as="section" className="home__card" aria-labelledby="home-eventos">
          <div className="home__card-head">
            <h2 id="home-eventos" className="home__card-title">
              Os teus próximos eventos
            </h2>
            <Link to="/estudante/agenda" className="home__link">
              Ver agenda
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="home__empty">Não há eventos marcados. Explora a agenda académica.</p>
          ) : (
            <ul className="home__list">
              {upcoming.map(({ event, registration }) => (
                <li key={event.id} className="home__item">
                  <span className="home__item-icon" aria-hidden="true">
                    <Calendar size={22} strokeWidth={1.75} />
                  </span>
                  <div className="home__item-text">
                    <Link to={`/estudante/agenda/${event.id}`} className="home__item-title">
                      {event.title}
                    </Link>
                    <span className="home__item-meta">
                      {joinMeta(formatDate(event.date), formatTime(event.date), event.location ?? 'Local a definir')}
                    </span>
                  </div>
                  {registration ? (
                    <Badge tone={REGISTRATION_STATUS[registration.status].tone}>
                      {HOME_STATUS_LABELS[registration.status] ?? REGISTRATION_STATUS[registration.status].label}
                    </Badge>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy === `event:${event.id}`}
                      aria-label={`Inscrever-me em ${event.title}`}
                      onClick={() => register(event.id, event.title)}
                    >
                      Inscrever-me
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card as="section" className="home__card" aria-labelledby="home-notificacoes">
          <div className="home__card-head">
            <h2 id="home-notificacoes" className="home__card-title">
              Últimas notificações
            </h2>
            <Link to="/estudante/notificacoes" className="home__link">
              Ver todas
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="home__empty">Não tens notificações.</p>
          ) : (
            <ul className="home__list">
              {notifications.map((notification) => (
                <li key={notification.id} className="home__item home__item--notification">
                  <span
                    className={['home__dot', notification.read ? null : 'home__dot--unread'].filter(Boolean).join(' ')}
                    aria-hidden="true"
                  />
                  <div className="home__item-text">
                    <button
                      type="button"
                      className="home__item-title home__item-title--button"
                      onClick={() => openNotification(notification)}
                    >
                      {notification.title}
                    </button>
                    <span className="home__item-meta">
                      {joinMeta(notification.categoryLabel, formatRelative(notification.createdAt))}
                    </span>
                  </div>
                  {!notification.read && <Badge tone="accent">Nova</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card as="section" aria-labelledby="home-sugestoes">
        <div className="home__card-head home__card-head--suggestions">
          <h2 id="home-sugestoes" className="home__card-title">
            Sugestões para ti
          </h2>
          {suggestions.basedOn.length > 0 && (
            <span className="home__based-on">Com base em: {suggestions.basedOn.join(', ')}</span>
          )}
        </div>

        {!hasInterests ? (
          <p className="home__empty">
            Ainda não escolheste interesses. <Link to="/estudante/perfil">Adiciona interesses ao teu perfil</Link> para
            receberes sugestões.
          </p>
        ) : !hasSuggestions ? (
          <p className="home__empty">De momento não há sugestões para os teus interesses.</p>
        ) : (
          <ul className="home__suggestions">
            {suggestions.event && (
              <li className="home__suggestion">
                <Chip tone="primary">Evento · {suggestions.event.typeLabel}</Chip>
                <h3 className="home__suggestion-title">
                  <Link to={`/estudante/agenda/${suggestions.event.id}`}>{suggestions.event.title}</Link>
                </h3>
                <p className="home__suggestion-meta">
                  {joinMeta(formatShortDate(suggestions.event.date), suggestions.event.location ?? 'Local a definir')}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy === `event:${suggestions.event.id}`}
                  aria-label={`Inscrever-me em ${suggestions.event.title}`}
                  onClick={() => suggestions.event && register(suggestions.event.id, suggestions.event.title)}
                >
                  Inscrever-me
                </Button>
              </li>
            )}
            {suggestions.group && (
              <li className="home__suggestion">
                <Chip tone="accent">{suggestions.group.typeLabel}</Chip>
                <h3 className="home__suggestion-title">
                  <Link to={`/estudante/grupos/${suggestions.group.id}`}>{suggestions.group.name}</Link>
                </h3>
                <p className="home__suggestion-meta">
                  {suggestions.group.membersCount === 1 ? '1 membro' : `${suggestions.group.membersCount} membros`}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy === `group:${suggestions.group.id}`}
                  aria-label={`${suggestions.group.access === 'livre' ? 'Aderir a' : 'Pedir adesão a'} ${suggestions.group.name}`}
                  onClick={() => suggestions.group && join(suggestions.group.id)}
                >
                  {suggestions.group.access === 'livre' ? 'Aderir' : 'Pedir adesão'}
                </Button>
              </li>
            )}
            {suggestions.opportunity && (
              <li className="home__suggestion">
                <Chip tone="primary">Oportunidade · {suggestions.opportunity.typeLabel}</Chip>
                <h3 className="home__suggestion-title">
                  <Link to={`/estudante/oportunidades/${suggestions.opportunity.id}`}>
                    {suggestions.opportunity.title}
                  </Link>
                </h3>
                <p className="home__suggestion-meta">
                  {joinMeta(suggestions.opportunity.entity, `até ${formatShortDate(suggestions.opportunity.deadline)}`)}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Ver detalhes de ${suggestions.opportunity.title}`}
                  onClick={() => suggestions.opportunity && navigate(`/estudante/oportunidades/${suggestions.opportunity.id}`)}
                >
                  Ver detalhes
                </Button>
              </li>
            )}
          </ul>
        )}
      </Card>
    </div>
  )
}

export default HomePage
