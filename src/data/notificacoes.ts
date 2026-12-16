import { t } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'
import type { AppData, AppNotification, NotificationCategory, NotificationPrefs, Role, User } from '../types'
import { toTime } from '../utils/format'

/** Separadores da página de notificações. */
export type NotificationTab = 'todas' | 'eventos' | 'lembretes' | 'recomendacoes' | 'inscricoes' | 'aprovacoes'

/** Separador e as categorias que mostra (`null` = todas). */
export type NotificationTabConfig = { value: NotificationTab; label: string; categories: NotificationCategory[] | null }

/** Nome de uma preferência de notificação. */
export type PrefKey = keyof NotificationPrefs

/** Separadores e preferências mostrados a cada perfil. */
export type NotificationConfig = {
  subtitle: string
  tabs: NotificationTabConfig[]
  prefs: { key: PrefKey; label: string }[]
}

/** Configuração das notificações do estudante. Cada separador agrupa várias categorias de notificação. */
/** Separador com o rótulo traduzido no momento em que é lido (getter). */
function tab(value: NotificationTab, labelKey: MessageKey, categories: NotificationCategory[] | null): NotificationTabConfig {
  return {
    value,
    get label() {
      return t(labelKey)
    },
    categories,
  }
}

/** Preferência com o rótulo traduzido no momento em que é lido (getter). */
function pref(key: PrefKey, labelKey: MessageKey) {
  return {
    key,
    get label() {
      return t(labelKey)
    },
  }
}

const STUDENT_CONFIG: NotificationConfig = {
  get subtitle() {
    return t('notificacoes.subtituloEstudante')
  },
  tabs: [
    tab('todas', 'notificacoes.todas', null),
    tab('eventos', 'notificacoes.eventos', ['evento']),
    tab('lembretes', 'notificacoes.lembretes', ['lembrete', 'inscricoes']),
    tab('recomendacoes', 'notificacoes.recomendacoes', ['recomendacao', 'sugestao', 'oportunidade']),
  ],
  prefs: [
    pref('eventos', 'notificacoes.prefEventos'),
    pref('lembretes', 'notificacoes.prefLembretes'),
    pref('recomendacoes', 'notificacoes.prefRecomendacoes'),
  ],
}

/** Configuração das notificações do organizador e do administrador. */
const ORGANIZER_CONFIG: NotificationConfig = {
  get subtitle() {
    return t('notificacoes.subtituloOrganizador')
  },
  tabs: [
    tab('todas', 'notificacoes.todas', null),
    tab('inscricoes', 'notificacoes.inscricoes', ['inscricoes']),
    tab('aprovacoes', 'notificacoes.aprovacoes', ['aprovacoes']),
    tab('lembretes', 'notificacoes.lembretes', ['lembrete', 'evento', 'alerta']),
  ],
  prefs: [
    pref('inscricoes', 'notificacoes.prefInscricoes'),
    pref('aprovacoes', 'notificacoes.prefAprovacoes'),
    pref('validacao', 'notificacoes.prefValidacao'),
    pref('capacidade', 'notificacoes.prefCapacidade'),
    pref('email', 'notificacoes.prefEmail'),
  ],
}

/** Configuração de notificações do perfil. */
export function configuracaoNotificacoes(role: Role): NotificationConfig {
  return role === 'estudante' ? STUDENT_CONFIG : ORGANIZER_CONFIG
}

/** Preferências por defeito, usadas quando o utilizador ainda não as alterou. */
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

/** Uma semana em milissegundos. */
const WEEK = 7 * 86400000

/** Valida o separador lido do URL. */
export function isNotificationTab(config: NotificationConfig, value: string | null): value is NotificationTab {
  return config.tabs.some((item) => item.value === value)
}

/** Preferências do utilizador completadas com os valores por defeito. */
export function preferenciasDe(user: User): Required<NotificationPrefs> {
  // As preferências guardadas sobrepõem-se às predefinidas.
  return { ...DEFAULT_PREFS, ...user.notificationPrefs }
}

/** Notificações do utilizador, das mais recentes para as mais antigas. */
export function notificacoesDe(db: AppData, userId: string): AppNotification[] {
  return db.notifications
    .filter((item) => item.userId === userId)
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt))
}

/** Notificações do separador escolhido. */
export function porSeparador(
  config: NotificationConfig,
  items: AppNotification[],
  tab: NotificationTab,
): AppNotification[] {
  const categories = config.tabs.find((item) => item.value === tab)?.categories
  // `categories` a `null` (separador "Todas") mostra tudo.
  return categories ? items.filter((item) => categories.includes(item.category)) : items
}

/** Agrupa em "Esta semana" e "Anteriores", omitindo grupos vazios. */
export function agruparPorSemana(
  items: AppNotification[],
  reference = Date.now(),
): { title: string; items: AppNotification[] }[] {
  const recent = items.filter((item) => reference - toTime(item.createdAt) < WEEK)
  const older = items.filter((item) => reference - toTime(item.createdAt) >= WEEK)
  return [
    { title: t('notificacoes.estaSemana'), items: recent },
    { title: t('notificacoes.anteriores'), items: older },
  ].filter((group) => group.items.length > 0)
}
