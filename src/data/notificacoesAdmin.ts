import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, Broadcast, BroadcastChannel, BroadcastStatus, BroadcastType, Role, User } from '../types'
import { formatDate, formatTime, toTime } from '../utils/format'
import { resolveAudience } from './admin'
import type { Audiencia, NovaNotificacao } from './admin'
import { COURSE_OPTIONS, interessesDisponiveis } from './formularioUtilizador'
import { BROADCAST_TYPE_LABELS, now } from './utils'

export type SeparadorNotificacoes = 'enviadas' | 'agendadas' | 'automaticas'

const STATUS_BY_TAB: Record<SeparadorNotificacoes, BroadcastStatus> = {
  enviadas: 'enviada',
  agendadas: 'agendada',
  automaticas: 'automatica',
}

export const SEPARADORES_NOTIFICACOES: { value: SeparadorNotificacoes; label: string }[] = [
  { value: 'enviadas', label: 'Enviadas' },
  { value: 'agendadas', label: 'Agendadas' },
  { value: 'automaticas', label: 'Automáticas' },
]

export const BROADCAST_STATUS: Record<BroadcastStatus, { label: string; tone: BadgeTone }> = {
  enviada: { label: 'Enviada', tone: 'success' },
  agendada: { label: 'Agendada', tone: 'warning' },
  automatica: { label: 'Automática', tone: 'accent' },
}

export function isSeparadorNotificacoes(value: string | null): value is SeparadorNotificacoes {
  return SEPARADORES_NOTIFICACOES.some((item) => item.value === value)
}

export function notificacoesPorSeparador(db: AppData, tab: SeparadorNotificacoes): Broadcast[] {
  const items = db.broadcasts.filter((item) => item.status === STATUS_BY_TAB[tab])
  return tab === 'agendadas'
    ? items.sort((a, b) => toTime(a.sendAt) - toTime(b.sendAt))
    : items.sort((a, b) => toTime(b.sendAt) - toTime(a.sendAt))
}

export function contarSeparadores(db: AppData): Record<SeparadorNotificacoes, number> {
  return {
    enviadas: notificacoesPorSeparador(db, 'enviadas').length,
    agendadas: notificacoesPorSeparador(db, 'agendadas').length,
    automaticas: notificacoesPorSeparador(db, 'automaticas').length,
  }
}

export function dataEnvio(sendAt: string): string {
  return `${formatDate(sendAt).slice(0, 5)} · ${formatTime(sendAt)}`
}

export function numero(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export type Destinatarios = 'todos' | 'estudantes' | 'inscritos' | 'interesse'

export const DESTINATARIOS: { value: Destinatarios; label: string }[] = [
  { value: 'todos', label: 'Todos os utilizadores' },
  { value: 'estudantes', label: 'Todos os estudantes' },
  { value: 'inscritos', label: 'Inscritos num evento' },
  { value: 'interesse', label: 'Utilizadores com um interesse' },
]

export const TIPOS_NOTIFICACAO = (Object.keys(BROADCAST_TYPE_LABELS) as BroadcastType[]).map((value) => ({
  value,
  label: BROADCAST_TYPE_LABELS[value],
}))

export const CANAIS: { value: BroadcastChannel; label: string }[] = [
  { value: 'app', label: 'App' },
  { value: 'app-email', label: 'App + email' },
]

export const TITULO_MAX = 60

const ROLE_FILTERS: { value: Role; label: string }[] = [
  { value: 'estudante', label: 'Papel: Estudantes' },
  { value: 'organizador', label: 'Papel: Organizadores' },
  { value: 'admin', label: 'Papel: Administradores' },
]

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

export type CampoNotificacao = 'type' | 'title' | 'message' | 'filter' | 'sendAt'

export type ErrosNotificacao = Partial<Record<CampoNotificacao, string>>

export const CAMPOS_NOTIFICACAO: CampoNotificacao[] = ['type', 'title', 'message', 'filter', 'sendAt']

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

export type OpcaoFiltro = { value: string; label: string }

export function opcoesFiltro(db: AppData, recipients: Destinatarios): { label: string; placeholder: string; options: OpcaoFiltro[]; required: boolean } {
  switch (recipients) {
    case 'todos':
      return { label: 'Filtrar por', placeholder: 'Sem filtro', options: ROLE_FILTERS, required: false }
    case 'estudantes':
      return {
        label: 'Filtrar por',
        placeholder: 'Sem filtro',
        options: COURSE_OPTIONS.map((item) => ({ value: item.value, label: `Curso: ${item.label}` })),
        required: false,
      }
    case 'inscritos':
      return {
        label: 'Evento',
        placeholder: 'Escolhe o evento',
        options: db.events
          .filter((event) => event.status === 'publicado')
          .sort((a, b) => toTime(a.date) - toTime(b.date))
          .map((event) => ({ value: event.id, label: event.title })),
        required: true,
      }
    case 'interesse':
      return {
        label: 'Interesse',
        placeholder: 'Escolhe o interesse',
        options: interessesDisponiveis(db).map((value) => ({ value, label: value })),
        required: true,
      }
  }
}

export function audienciaDoFormulario(form: NotificacaoForm): Audiencia | null {
  switch (form.recipients) {
    case 'todos':
      return form.filter ? { kind: 'papel', role: form.filter as Role } : { kind: 'todos' }
    case 'estudantes':
      return form.filter ? { kind: 'curso', course: form.filter } : { kind: 'estudantes' }
    case 'inscritos':
      return form.filter ? { kind: 'inscritos', eventId: form.filter } : null
    case 'interesse':
      return form.filter ? { kind: 'interesse', interest: form.filter } : null
  }
}

export function alcance(db: AppData, sender: User, form: NotificacaoForm): number {
  const audience = audienciaDoFormulario(form)
  if (!audience) return 0
  try {
    return resolveAudience(db, sender, audience).users.length
  } catch {
    return 0
  }
}

export function validarNotificacao(form: NotificacaoForm): ErrosNotificacao {
  const errors: ErrosNotificacao = {}
  const title = form.title.trim()
  if (!form.type) errors.type = 'Erro: escolhe o tipo de notificação'
  if (!title) errors.title = 'Erro: indica o título'
  else if (title.length > TITULO_MAX) errors.title = `Erro: o título não pode ter mais de ${TITULO_MAX} caracteres`
  if (!form.message.trim()) errors.message = 'Erro: escreve a mensagem'
  if (!audienciaDoFormulario(form)) {
    errors.filter = form.recipients === 'inscritos' ? 'Erro: escolhe o evento' : 'Erro: escolhe o interesse'
  }
  if (form.when === 'agendar') {
    if (!form.sendAt) errors.sendAt = 'Erro: indica a data e a hora do envio'
    else if (form.sendAt <= now()) errors.sendAt = 'Erro: a data de envio tem de ser no futuro'
  }
  return errors
}

export function paraNovaNotificacao(form: NotificacaoForm): NovaNotificacao {
  const audience = audienciaDoFormulario(form)
  if (!form.type || !audience) throw new Error('Completa os campos obrigatórios.')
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
