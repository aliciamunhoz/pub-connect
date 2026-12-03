import { Link, useNavigate } from 'react-router-dom'
import Badge from '../ui/Badge'
import Card from '../ui/Card'
import { marcarNotificacaoLida } from '../../data/estudante'
import { ultimasNotificacoes } from '../../data/paginaInicial'
import { linkTargetPath } from '../../routeTable'
import type { AppData, AppNotification, User } from '../../types'
import { formatRelative, joinMeta } from '../../utils/format'
import './Home.css'

export type LatestNotificationsCardProps = {
  db: AppData
  user: User
}

function LatestNotificationsCard({ db, user }: LatestNotificationsCardProps) {
  const navigate = useNavigate()
  const notifications = ultimasNotificacoes(db, user.id)
  const listPath = `/${user.role}/notificacoes`

  const open = (notification: AppNotification) => {
    if (!notification.read) marcarNotificacaoLida(user.id, notification.id).catch(() => undefined)
    navigate(notification.link ? linkTargetPath(user.role, notification.link) : listPath)
  }

  return (
    <Card as="section" className="home__card" aria-labelledby="home-notificacoes">
      <div className="home__card-head">
        <h2 id="home-notificacoes" className="home__card-title">
          Últimas notificações
        </h2>
        <Link to={listPath} className="home__link">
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
                  onClick={() => open(notification)}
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
  )
}

export default LatestNotificationsCard
