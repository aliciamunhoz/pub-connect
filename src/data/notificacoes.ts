import type { AppData, AppNotification, NotificationCategory, NotificationPrefs, User } from '../types'
import { toTime } from '../utils/format'

export type NotificationTab = 'todas' | 'eventos' | 'lembretes' | 'recomendacoes'

export const NOTIFICATION_TABS: { value: NotificationTab; label: string; categories: NotificationCategory[] | null }[] = [
  { value: 'todas', label: 'Todas', categories: null },
  { value: 'eventos', label: 'Eventos', categories: ['evento'] },
  { value: 'lembretes', label: 'Lembretes', categories: ['lembrete', 'inscricoes'] },
  { value: 'recomendacoes', label: 'Recomendações', categories: ['recomendacao', 'sugestao', 'oportunidade'] },
]

export const NOTIFICATION_PREFS: { key: keyof NotificationPrefs; label: string }[] = [
  { key: 'eventos', label: 'Alertas de eventos' },
  { key: 'lembretes', label: 'Lembretes de inscrição' },
  { key: 'recomendacoes', label: 'Recomendações por interesse' },
]

const DEFAULT_PREFS: NotificationPrefs = { eventos: true, lembretes: true, recomendacoes: true }

const WEEK = 7 * 86400000

export function isNotificationTab(value: string | null): value is NotificationTab {
  return NOTIFICATION_TABS.some((item) => item.value === value)
}

export function preferenciasDe(user: User): NotificationPrefs {
  return { ...DEFAULT_PREFS, ...user.notificationPrefs }
}

export function notificacoesDe(db: AppData, userId: string): AppNotification[] {
  return db.notifications
    .filter((item) => item.userId === userId)
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt))
}

export function porSeparador(items: AppNotification[], tab: NotificationTab): AppNotification[] {
  const categories = NOTIFICATION_TABS.find((item) => item.value === tab)?.categories
  return categories ? items.filter((item) => categories.includes(item.category)) : items
}

export function agruparPorSemana(
  items: AppNotification[],
  reference = Date.now(),
): { title: string; items: AppNotification[] }[] {
  const recent = items.filter((item) => reference - toTime(item.createdAt) < WEEK)
  const older = items.filter((item) => reference - toTime(item.createdAt) >= WEEK)
  return [
    { title: 'Esta semana', items: recent },
    { title: 'Anteriores', items: older },
  ].filter((group) => group.items.length > 0)
}
