import type { AppData, AppNotification, NotificationCategory, NotificationPrefs, Role, User } from '../types'
import { toTime } from '../utils/format'

export type NotificationTab = 'todas' | 'eventos' | 'lembretes' | 'recomendacoes' | 'inscricoes' | 'aprovacoes'

export type NotificationTabConfig = { value: NotificationTab; label: string; categories: NotificationCategory[] | null }

export type PrefKey = keyof NotificationPrefs

export type NotificationConfig = {
  subtitle: string
  tabs: NotificationTabConfig[]
  prefs: { key: PrefKey; label: string }[]
}

const STUDENT_CONFIG: NotificationConfig = {
  subtitle: 'Alertas de eventos, lembretes de inscrição e recomendações',
  tabs: [
    { value: 'todas', label: 'Todas', categories: null },
    { value: 'eventos', label: 'Eventos', categories: ['evento'] },
    { value: 'lembretes', label: 'Lembretes', categories: ['lembrete', 'inscricoes'] },
    { value: 'recomendacoes', label: 'Recomendações', categories: ['recomendacao', 'sugestao', 'oportunidade'] },
  ],
  prefs: [
    { key: 'eventos', label: 'Alertas de eventos' },
    { key: 'lembretes', label: 'Lembretes de inscrição' },
    { key: 'recomendacoes', label: 'Recomendações por interesse' },
  ],
}

const ORGANIZER_CONFIG: NotificationConfig = {
  subtitle: 'Inscrições, aprovações e lembretes',
  tabs: [
    { value: 'todas', label: 'Todas', categories: null },
    { value: 'inscricoes', label: 'Inscrições', categories: ['inscricoes'] },
    { value: 'aprovacoes', label: 'Aprovações', categories: ['aprovacoes'] },
    { value: 'lembretes', label: 'Lembretes', categories: ['lembrete', 'evento', 'alerta'] },
  ],
  prefs: [
    { key: 'inscricoes', label: 'Novas inscrições' },
    { key: 'aprovacoes', label: 'Decisões da administração' },
    { key: 'validacao', label: 'Lembretes de validação' },
    { key: 'capacidade', label: 'Capacidade do evento' },
    { key: 'email', label: 'Receber também por email' },
  ],
}

export function configuracaoNotificacoes(role: Role): NotificationConfig {
  return role === 'estudante' ? STUDENT_CONFIG : ORGANIZER_CONFIG
}

const DEFAULT_PREFS: Required<NotificationPrefs> = {
  eventos: true,
  lembretes: true,
  recomendacoes: true,
  inscricoes: true,
  aprovacoes: true,
  validacao: true,
  capacidade: true,
  email: false,
  app: true,
}

const WEEK = 7 * 86400000

export function isNotificationTab(config: NotificationConfig, value: string | null): value is NotificationTab {
  return config.tabs.some((item) => item.value === value)
}

export function preferenciasDe(user: User): Required<NotificationPrefs> {
  return { ...DEFAULT_PREFS, ...user.notificationPrefs }
}

export function notificacoesDe(db: AppData, userId: string): AppNotification[] {
  return db.notifications
    .filter((item) => item.userId === userId)
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt))
}

export function porSeparador(
  config: NotificationConfig,
  items: AppNotification[],
  tab: NotificationTab,
): AppNotification[] {
  const categories = config.tabs.find((item) => item.value === tab)?.categories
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
