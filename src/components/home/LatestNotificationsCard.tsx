import { Link, useNavigate } from 'react-router-dom'
import Badge from '../ui/Badge'
import Card from '../ui/Card'
import { useLanguage } from '../../context/useLanguage'
import { marcarNotificacaoLida } from '../../data/estudante'
import { ultimasNotificacoes } from '../../data/paginaInicial'
import { notificationCategoryLabel } from '../../i18n/labels'
import { linkTargetPath } from '../../routeTable'
import type { AppData, AppNotification, User } from '../../types'
import { formatRelative, joinMeta } from '../../utils/format'
import './Home.css'

/** Props do cartão de notificações. */
export type LatestNotificationsCardProps = {
  db: AppData
  user: User
}

/** Cartão da página inicial com as últimas notificações e o link para as ver todas. */
function LatestNotificationsCard({ db, user }: LatestNotificationsCardProps) {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const notifications = ultimasNotificacoes(db, user.id)
  const listPath = `/${user.role}/notificacoes`

  const open = (notification: AppNotification) => {
    // Marca como lida em segundo plano; uma falha aqui não impede a navegação.
    if (!notification.read) marcarNotificacaoLida(user.id, notification.id).catch(() => undefined)
    // Abre o destino da notificação ou, sem destino, a lista completa.
    navigate(notification.link ? linkTargetPath(user.role, notification.link) : listPath)
  }

  return (
    <Card as="section" className="home__card" aria-labelledby="home-notificacoes">
      <div className="home__card-head">
        <h2 id="home-notificacoes" className="home__card-title">
          {t('cartaoNotificacoes.titulo')}
        </h2>
        <Link to={listPath} className="home__link">
          {t('comum.verTodas')}
        </Link>
      </div>
      {notifications.length === 0 ? (
        <p className="home__empty">{t('cartaoNotificacoes.vazio')}</p>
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
                  {joinMeta(notificationCategoryLabel(notification), formatRelative(notification.createdAt))}
                </span>
              </div>
              {!notification.read && <Badge tone="accent">{t('comum.nova')}</Badge>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default LatestNotificationsCard
