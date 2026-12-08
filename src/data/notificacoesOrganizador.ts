import type { AppData, BroadcastChannel, BroadcastType, RegistrationStatus, User } from '../types'
import { toTime } from '../utils/format'
import { resolveAudience } from './admin'
import type { Audiencia, NovaNotificacao } from './admin'
import { TITULO_MAX, numero } from './notificacoesAdmin'
import { now } from './utils'

export type TipoNotificacaoOrg = 'lembrete' | 'alteracao' | 'aviso-grupo' | 'outro'

export const TIPOS_NOTIFICACAO_ORG: { value: TipoNotificacaoOrg; label: string; type: BroadcastType }[] = [
  { value: 'lembrete', label: 'Lembrete', type: 'lembrete' },
  { value: 'alteracao', label: 'Alteração ao evento', type: 'evento' },
  { value: 'aviso-grupo', label: 'Aviso ao grupo', type: 'aviso' },
  { value: 'outro', label: 'Outro', type: 'aviso' },
]

export type FiltroInscritos = 'confirmados-espera' | 'confirmados' | 'lista-espera' | 'por-validar'

const ESTADOS_POR_FILTRO: Record<FiltroInscritos, RegistrationStatus[]> = {
  'confirmados-espera': ['confirmada', 'lista-espera'],
  confirmados: ['confirmada'],
  'lista-espera': ['lista-espera'],
  'por-validar': ['pendente'],
}

export const FILTROS_INSCRITOS: { value: FiltroInscritos; label: string }[] = [
  { value: 'confirmados-espera', label: 'Confirmados ou lista de espera' },
  { value: 'confirmados', label: 'Só confirmados' },
  { value: 'lista-espera', label: 'Só lista de espera' },
  { value: 'por-validar', label: 'Inscrições por validar' },
]

export type NotificacaoOrgForm = {
  type: TipoNotificacaoOrg | ''
  title: string
  message: string
  recipients: string
  filter: FiltroInscritos
  when: 'agora' | 'agendar'
  sendAt: string
  channel: BroadcastChannel
}

export type CampoNotificacaoOrg = 'type' | 'title' | 'message' | 'recipients' | 'sendAt'

export type ErrosNotificacaoOrg = Partial<Record<CampoNotificacaoOrg, string>>

export const CAMPOS_NOTIFICACAO_ORG: CampoNotificacaoOrg[] = ['type', 'title', 'message', 'recipients', 'sendAt']

export type DestinoOrg = { value: string; label: string; name: string; kind: 'evento' | 'grupo'; count: number }

export function formularioNotificacaoOrgVazio(): NotificacaoOrgForm {
  return {
    type: '',
    title: '',
    message: '',
    recipients: '',
    filter: 'confirmados-espera',
    when: 'agora',
    sendAt: '',
    channel: 'app-email',
  }
}

type AudienciaOrg = Extract<Audiencia, { kind: 'inscritos' } | { kind: 'membros' }>

function audienciaDe(recipients: string, filter: FiltroInscritos): AudienciaOrg | null {
  const [kind, id] = recipients.split(':')
  if (!id) return null
  if (kind === 'evento') return { kind: 'inscritos', eventId: id, statuses: ESTADOS_POR_FILTRO[filter] }
  if (kind === 'grupo') return { kind: 'membros', groupId: id }
  return null
}

function contar(db: AppData, sender: User, audience: Audiencia): number {
  try {
    return resolveAudience(db, sender, audience).users.length
  } catch {
    return 0
  }
}

export function destinosDoOrganizador(db: AppData, sender: User, filter: FiltroInscritos, reference = now()): DestinoOrg[] {
  const events = db.events
    .filter(
      (event) =>
        event.createdBy === sender.id &&
        (event.status === 'publicado' || event.status === 'pendente') &&
        event.date >= reference.slice(0, 10),
    )
    .sort((a, b) => toTime(a.date) - toTime(b.date))
    .map((event) => {
      const count = contar(db, sender, { kind: 'inscritos', eventId: event.id, statuses: ESTADOS_POR_FILTRO[filter] })
      return {
        value: `evento:${event.id}`,
        label: `Inscritos em ${event.title} (${numero(count)})`,
        name: event.title,
        kind: 'evento' as const,
        count,
      }
    })
  const groups = db.groups
    .filter((group) => group.managerId === sender.id && group.status === 'ativo')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
    .map((group) => {
      const count = contar(db, sender, { kind: 'membros', groupId: group.id })
      return {
        value: `grupo:${group.id}`,
        label: `Membros de ${group.name} (${numero(count)})`,
        name: group.name,
        kind: 'grupo' as const,
        count,
      }
    })
  return [...events, ...groups]
}

export function alcanceOrg(db: AppData, sender: User, form: NotificacaoOrgForm): number {
  const audience = audienciaDe(form.recipients, form.filter)
  return audience ? contar(db, sender, audience) : 0
}

export function validarNotificacaoOrg(form: NotificacaoOrgForm): ErrosNotificacaoOrg {
  const errors: ErrosNotificacaoOrg = {}
  const title = form.title.trim()
  if (!form.type) errors.type = 'Erro: escolhe o tipo de notificação'
  if (!title) errors.title = 'Erro: indica o título'
  else if (title.length > TITULO_MAX) errors.title = `Erro: o título não pode ter mais de ${TITULO_MAX} caracteres`
  if (!form.message.trim()) errors.message = 'Erro: escreve a mensagem'
  if (!audienciaDe(form.recipients, form.filter)) errors.recipients = 'Erro: escolhe os destinatários'
  if (form.when === 'agendar') {
    if (!form.sendAt) errors.sendAt = 'Erro: indica a data e a hora do envio'
    else if (form.sendAt <= now()) errors.sendAt = 'Erro: a data de envio tem de ser no futuro'
  }
  return errors
}

export function paraNotificacaoOrg(form: NotificacaoOrgForm): NovaNotificacao {
  const audience = audienciaDe(form.recipients, form.filter)
  const type = TIPOS_NOTIFICACAO_ORG.find((item) => item.value === form.type)?.type
  if (!type || !audience) throw new Error('Completa os campos obrigatórios.')
  return {
    title: form.title,
    message: form.message,
    type,
    audience,
    channel: form.channel,
    sendAt: form.when === 'agendar' ? form.sendAt : undefined,
    link: audience.kind === 'inscritos' ? { type: 'event', id: audience.eventId } : { type: 'group', id: audience.groupId },
  }
}

export function resumoDaMensagem(message: string, max = 70): string {
  const text = message.trim()
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}
