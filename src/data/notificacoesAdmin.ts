import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, Broadcast, BroadcastChannel, BroadcastStatus, BroadcastType, Role, User } from '../types'
import { getCurrentLanguage, option, t } from '../i18n/translate'
import { formatDate, formatTime, toTime } from '../utils/format'
import { resolveAudience } from './admin'
import type { Audiencia, NovaNotificacao } from './admin'
import { interestLabel } from '../i18n/labels'
import { COURSE_OPTIONS, interessesDisponiveis } from './formularioUtilizador'
import { BROADCAST_TYPE_LABELS, now } from './utils'

/** Separadores da lista de envios do administrador. */
export type SeparadorNotificacoes = 'enviadas' | 'agendadas' | 'automaticas'

/** Estado de envio que cada separador mostra. */
const STATUS_BY_TAB: Record<SeparadorNotificacoes, BroadcastStatus> = {
  enviadas: 'enviada',
  agendadas: 'agendada',
  automaticas: 'automatica',
}

/** Rótulos dos separadores. */
export const SEPARADORES_NOTIFICACOES: { value: SeparadorNotificacoes; label: string }[] = [
  option('enviadas', 'envio.separadorEnviadas'),
  option('agendadas', 'envio.separadorAgendadas'),
  option('automaticas', 'envio.separadorAutomaticas'),
]

/** Rótulo e cor do badge de cada estado de envio. */
export const BROADCAST_STATUS: Record<BroadcastStatus, { label: string; tone: BadgeTone }> = {
  enviada: {
    get label() {
      return t('envio.estadoEnviada')
    },
    tone: 'success',
  },
  agendada: {
    get label() {
      return t('envio.estadoAgendada')
    },
    tone: 'warning',
  },
  automatica: {
    get label() {
      return t('envio.estadoAutomatica')
    },
    tone: 'accent',
  },
}

/** Valida o separador lido do URL. */
export function isSeparadorNotificacoes(value: string | null): value is SeparadorNotificacoes {
  return SEPARADORES_NOTIFICACOES.some((item) => item.value === value)
}

/** Envios do separador: agendados pelo mais próximo, os outros pelo mais recente. */
export function notificacoesPorSeparador(db: AppData, tab: SeparadorNotificacoes): Broadcast[] {
  const items = db.broadcasts.filter((item) => item.status === STATUS_BY_TAB[tab])
  // Agendadas: a próxima primeiro. Enviadas e automáticas: a mais recente primeiro.
  return tab === 'agendadas'
    ? items.sort((a, b) => toTime(a.sendAt) - toTime(b.sendAt))
    : items.sort((a, b) => toTime(b.sendAt) - toTime(a.sendAt))
}

/** Número de envios em cada separador. */
export function contarSeparadores(db: AppData): Record<SeparadorNotificacoes, number> {
  return {
    enviadas: notificacoesPorSeparador(db, 'enviadas').length,
    agendadas: notificacoesPorSeparador(db, 'agendadas').length,
    automaticas: notificacoesPorSeparador(db, 'automaticas').length,
  }
}

/** Data e hora curtas do envio, ex.: "15/03 · 10:00". */
export function dataEnvio(sendAt: string): string {
  // Só dia e mês (`DD/MM`), para caber na tabela.
  return `${formatDate(sendAt).slice(0, 5)} · ${formatTime(sendAt)}`
}

/** Número com separador de milhares (ponto). */
export function numero(value: number): string {
  // Insere um ponto a cada três dígitos a contar da direita (1.234).
  // Separador dos milhares conforme o idioma: ponto em português, vírgula em inglês.
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, getCurrentLanguage() === 'pt' ? '.' : ',')
}

/** Grupos de destinatários do formulário. */
export type Destinatarios = 'todos' | 'estudantes' | 'inscritos' | 'interesse'

/** Opções de destinatários. */
export const DESTINATARIOS: { value: Destinatarios; label: string }[] = [
  option('todos', 'envio.destTodos'),
  option('estudantes', 'envio.destEstudantes'),
  option('inscritos', 'envio.destInscritos'),
  option('interesse', 'envio.destInteresse'),
]

/** Opções do select de tipo de notificação. */
export const TIPOS_NOTIFICACAO = (Object.keys(BROADCAST_TYPE_LABELS) as BroadcastType[]).map((value) =>
  option(value, `tipoEnvio.${value}`),
)

/** Opções de canal de envio. */
export const CANAIS: { value: BroadcastChannel; label: string }[] = [
  option('app', 'canalEnvio.app'),
  option('app-email', 'canalEnvio.app-email'),
]

/** Comprimento máximo do título. */
export const TITULO_MAX = 60

/** Opções de filtro por perfil quando os destinatários são todos. */
const ROLE_FILTERS: { value: Role; label: string }[] = [
  option('estudante', 'envio.papelEstudantes'),
  option('organizador', 'envio.papelOrganizadores'),
  option('admin', 'envio.papelAdmins'),
]

/** Formulário de notificação do administrador. */
export type NotificacaoForm = {
  type: BroadcastType | ''
  title: string
  message: string
  recipients: Destinatarios
  filter: string
  when: 'agora' | 'agendar'
  sendAt: string
  channel: BroadcastChannel
}

/** Campos validados no formulário. */
export type CampoNotificacao = 'type' | 'title' | 'message' | 'filter' | 'sendAt'

/** Mensagem de erro por campo. */
export type ErrosNotificacao = Partial<Record<CampoNotificacao, string>>

/** Ordem dos campos, usada para mostrar o primeiro erro. */
export const CAMPOS_NOTIFICACAO: CampoNotificacao[] = ['type', 'title', 'message', 'filter', 'sendAt']

/** Formulário vazio para uma nova notificação. */
export function formularioNotificacaoVazio(): NotificacaoForm {
  return {
    type: '',
    title: '',
    message: '',
    recipients: 'todos',
    filter: '',
    when: 'agora',
    sendAt: '',
    channel: 'app-email',
  }
}

/** Opção do select de filtro. */
export type OpcaoFiltro = { value: string; label: string }

/** Configuração do segundo select (filtro), que muda conforme os destinatários. */
export function opcoesFiltro(db: AppData, recipients: Destinatarios): { label: string; placeholder: string; options: OpcaoFiltro[]; required: boolean } {
  // O segundo select muda conforme os destinatários: perfil, curso, evento ou interesse.
  switch (recipients) {
    case 'todos':
      return { label: t('envio.filtrarPor'), placeholder: t('envio.semFiltro'), options: ROLE_FILTERS, required: false }
    case 'estudantes':
      return {
        label: t('envio.filtrarPor'),
        placeholder: t('envio.semFiltro'),
        options: COURSE_OPTIONS.map((item) => ({ value: item.value, label: t('envio.curso', { course: item.label }) })),
        required: false,
      }
    case 'inscritos':
      return {
        label: t('envio.evento'),
        placeholder: t('envio.escolheEvento'),
        options: db.events
          .filter((event) => event.status === 'publicado')
          .sort((a, b) => toTime(a.date) - toTime(b.date))
          .map((event) => ({ value: event.id, label: event.title })),
        required: true,
      }
    case 'interesse':
      return {
        label: t('envio.interesse'),
        placeholder: t('envio.escolheInteresse'),
        options: interessesDisponiveis(db).map((value) => ({ value, label: interestLabel(value) })),
        required: true,
      }
  }
}

/** Converte destinatários e filtro num público (`Audiencia`); `null` se faltar o filtro obrigatório. */
export function audienciaDoFormulario(form: NotificacaoForm): Audiencia | null {
  switch (form.recipients) {
    // Sem filtro: todos. Com filtro: só um perfil.
    case 'todos':
      return form.filter ? { kind: 'papel', role: form.filter as Role } : { kind: 'todos' }
    case 'estudantes':
      return form.filter ? { kind: 'curso', course: form.filter } : { kind: 'estudantes' }
    // Inscritos e interesse exigem o filtro; sem ele o público fica incompleto (`null`).
    case 'inscritos':
      return form.filter ? { kind: 'inscritos', eventId: form.filter } : null
    case 'interesse':
      return form.filter ? { kind: 'interesse', interest: form.filter } : null
  }
}

/** Quantas pessoas vão receber a notificação com as escolhas atuais. */
export function alcance(db: AppData, sender: User, form: NotificacaoForm): number {
  const audience = audienciaDoFormulario(form)
  if (!audience) return 0
  try {
    // Um público inválido conta 0 em vez de mostrar erro.
    return resolveAudience(db, sender, audience).users.length
  } catch {
    return 0
  }
}

/** Valida o formulário: tipo, título, filtro obrigatório e data de envio no futuro. */
export function validarNotificacao(form: NotificacaoForm): ErrosNotificacao {
  const errors: ErrosNotificacao = {}
  const title = form.title.trim()
  if (!form.type) errors.type = t('envio.erroTipo')
  if (!title) errors.title = t('envio.erroTitulo')
  else if (title.length > TITULO_MAX) errors.title = t('envio.erroTituloLongo', { max: TITULO_MAX })
  if (!form.message.trim()) errors.message = t('envio.erroMensagem')
  // Público incompleto: o erro aparece no campo de filtro.
  if (!audienciaDoFormulario(form)) {
    errors.filter = form.recipients === 'inscritos' ? t('envio.erroEvento') : t('envio.erroInteresse')
  }
  // A data só é obrigatória quando o envio é agendado.
  if (form.when === 'agendar') {
    if (!form.sendAt) errors.sendAt = t('envio.erroData')
    else if (form.sendAt <= now()) errors.sendAt = t('envio.erroDataPassada')
  }
  return errors
}

/** Converte o formulário nos dados esperados por `enviarNotificacao`. */
export function paraNovaNotificacao(form: NotificacaoForm): NovaNotificacao {
  const audience = audienciaDoFormulario(form)
  if (!form.type || !audience) throw new Error(t('envio.completaCampos'))
  return {
    title: form.title,
    message: form.message,
    type: form.type,
    audience,
    channel: form.channel,
    sendAt: form.when === 'agendar' ? form.sendAt : undefined,
    link: audience.kind === 'inscritos' ? { type: 'event', id: audience.eventId } : null,
  }
}
