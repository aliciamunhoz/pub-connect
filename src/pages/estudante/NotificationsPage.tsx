import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Tabs from '../../components/ui/Tabs'
import Toggle from '../../components/ui/Toggle'
import { useLanguage } from '../../context/useLanguage'
import { notificationCategoryLabel } from '../../i18n/labels'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { atualizarPreferenciasNotificacoes, marcarNotificacaoLida, marcarTodasLidas } from '../../data/estudante'
import {
  agruparPorSemana,
  configuracaoNotificacoes,
  isNotificationTab,
  notificacoesDe,
  porSeparador,
  preferenciasDe,
} from '../../data/notificacoes'
import type { NotificationTab, PrefKey } from '../../data/notificacoes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { linkTargetPath } from '../../routeTable'
import type { AppNotification } from '../../types'
import { formatRelative, joinMeta } from '../../utils/format'
import './NotificationsPage.css'

/**
 * Notificações agrupadas por semana, com separadores, marcar como lidas e preferências. Também é usada pelo organizador (o administrador tem a sua página de envios).
 */
function NotificationsPage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('notificacoes.titulo'))
  const navigate = useNavigate()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(false)

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="notifications__muted">{t('notificacoes.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="notifications__muted">{t('comum.aCarregar')}</p>

  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  // Estudante e organizador têm separadores e preferências diferentes.
  const config = configuracaoNotificacoes(user.role)
  const tabParam = params.get('separador')
  const tab: NotificationTab = isNotificationTab(config, tabParam) ? tabParam : 'todas'
  const all = notificacoesDe(db, user.id)
  const visible = porSeparador(config, all, tab)
  // Divide em "Esta semana" e "Anteriores".
  const groups = agruparPorSemana(visible)
  const unreadVisible = visible.filter((item) => !item.read)
  const prefs = preferenciasDe(user)

  const changeTab = (value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'todas') next.delete('separador')
    else next.set('separador', value)
    setParams(next, { replace: true })
  }

  const markRead = async (notification: AppNotification) => {
    try {
      await marcarNotificacaoLida(user.id, notification.id)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('notificacoes.erroLida'))
    }
  }

  const open = async (notification: AppNotification) => {
    // Abrir marca como lida e segue o link, se houver.
    if (!notification.read) await markRead(notification)
    if (notification.link) navigate(linkTargetPath(user.role, notification.link))
  }

  const markAll = async () => {
    setBusy(true)
    try {
      // Em "Todas" marca tudo; num separador, só as visíveis nesse separador.
      const count = await marcarTodasLidas(
        user.id,
        tab === 'todas' ? undefined : unreadVisible.map((item) => item.id),
      )
      toast.success(tc(count, 'notificacoes.marcadas.um', 'notificacoes.marcadas.varios'))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('notificacoes.erroLidas'))
    } finally {
      setBusy(false)
    }
  }

  const changePref = async (key: PrefKey, value: boolean) => {
    try {
      await atualizarPreferenciasNotificacoes(user.id, { ...prefs, [key]: value })
      const label = config.prefs.find((item) => item.key === key)?.label ?? t('notificacoes.preferencia')
      toast.info(t(value ? 'notificacoes.ativados' : 'notificacoes.desativados', { label }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('notificacoes.erroPreferencia'))
    }
  }

  return (
    <div className="notifications">
      <header className="notifications__header">
        <div className="notifications__heading">
          <h1 className="notifications__title">{t('notificacoes.titulo')}</h1>
          <p className="notifications__muted">{config.subtitle}</p>
        </div>
        <div className="notifications__actions">
          <Button variant="link" disabled={busy || unreadVisible.length === 0} onClick={markAll}>
            {tab === 'todas' ? t('notificacoes.marcarTodas') : t('notificacoes.marcarEstas')}
          </Button>
          {user.role === 'organizador' && (
            <Link to="/organizador/notificacoes/nova" className="btn btn--primary btn--md">
              {t('notificacoes.nova')}
            </Link>
          )}
        </div>
      </header>

      <Tabs
        label={t('notificacoes.tipos')}
        value={tab}
        onChange={changeTab}
        items={config.tabs.map((item) => ({
          value: item.value,
          label: item.label,
          count: item.value === 'todas' ? all.length : undefined,
        }))}
      >
        <div className="notifications__layout">
          <div className="notifications__main">
            {groups.length === 0 ? (
              <Card>
                <p className="notifications__muted">{t('notificacoes.semNotificacoes')}</p>
              </Card>
            ) : (
              groups.map((group) => (
                <Card as="section" key={group.title} aria-label={group.title}>
                  <h2 className="notifications__card-title">{group.title}</h2>
                  <ul className="notifications__list">
                    {group.items.map((notification) => (
                      <li
                        key={notification.id}
                        className={[
                          'notifications__item',
                          notification.read ? null : 'notifications__item--unread',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <span className="notifications__dot" aria-hidden="true" />
                        <div className="notifications__text">
                          <button
                            type="button"
                            className="notifications__item-title"
                            onClick={() => open(notification)}
                          >
                            {!notification.read && <span className="sr-only">{t('notificacoes.porLer')}</span>}
                            {notification.title}
                          </button>
                          {notification.message && (
                            <span className="notifications__message">{notification.message}</span>
                          )}
                          <span className="notifications__meta">
                            {joinMeta(notificationCategoryLabel(notification), formatRelative(notification.createdAt))}
                          </span>
                        </div>
                        {!notification.read && (
                          <div className="notifications__item-actions">
                            <Badge tone="accent">{t('notificacoes.badgeNova')}</Badge>
                            <button
                              type="button"
                              className="notifications__mark"
                              aria-label={t('notificacoes.marcarLidaDe', { title: notification.title })}
                              onClick={() => markRead(notification)}
                            >
                              {t('notificacoes.marcarLida')}
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </Card>
              ))
            )}
          </div>

          <Card as="section" className="notifications__prefs" aria-labelledby="notificacoes-preferencias">
            <h2 id="notificacoes-preferencias" className="notifications__card-title">
              {t('notificacoes.preferencias')}
            </h2>
            {config.prefs.map((item) => (
              <Toggle
                key={item.key}
                label={item.label}
                checked={prefs[item.key]}
                onChange={(event) => changePref(item.key, event.target.checked)}
              />
            ))}
          </Card>
        </div>
      </Tabs>
    </div>
  )
}

export default NotificationsPage
