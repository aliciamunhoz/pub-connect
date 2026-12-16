import type { AcademicEvent, AppData, BroadcastChannel, BroadcastType, RegistrationStatus, User } from '../types'
import { interestLabel } from '../i18n/labels'
import { option, t } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'
import { formatDate, formatTime, joinMeta, toTime } from '../utils/format'
import { resolveAudience } from './admin'
import type { Audiencia, NovaNotificacao } from './admin'
import { TITULO_MAX, numero } from './notificacoesAdmin'
import { now } from './utils'

/** Tipos de notificação que o organizador pode enviar. */
export type TipoNotificacaoOrg = 'lembrete' | 'alteracao' | 'aviso-grupo' | 'outro'

/** Opções de tipo, com o tipo de envio correspondente. */
export const TIPOS_NOTIFICACAO_ORG: { value: TipoNotificacaoOrg; label: string; type: BroadcastType }[] = [
  tipoOrg('lembrete', 'envio.tipoLembrete', 'lembrete'),
  tipoOrg('alteracao', 'envio.tipoAlteracao', 'evento'),
  tipoOrg('aviso-grupo', 'envio.tipoAvisoGrupo', 'aviso'),
  tipoOrg('outro', 'envio.tipoOutro', 'aviso'),
]

/**
 * Tipo de notificação do organizador com o rótulo traduzido no momento em que é lido.
 * (Não se usa `...option()`: o spread leria o getter uma só vez e o rótulo ficaria fixo.)
 */
function tipoOrg(value: TipoNotificacaoOrg, labelKey: MessageKey, type: BroadcastType) {
  return {
    value,
    get label() {
      return t(labelKey)
    },
    type,
  }
}

/** Que inscritos de um evento recebem a notificação. */
export type FiltroInscritos = 'confirmados-espera' | 'confirmados' | 'lista-espera' | 'por-validar'

/** Estados de inscrição incluídos em cada filtro. */
const ESTADOS_POR_FILTRO: Record<FiltroInscritos, RegistrationStatus[]> = {
  'confirmados-espera': ['confirmada', 'lista-espera'],
  confirmados: ['confirmada'],
  'lista-espera': ['lista-espera'],
  'por-validar': ['pendente'],
}

/** Opções do filtro de inscritos. */
export const FILTROS_INSCRITOS: { value: FiltroInscritos; label: string }[] = [
  option('confirmados-espera', 'envio.filtroConfirmadosEspera'),
  option('confirmados', 'envio.filtroConfirmados'),
  option('lista-espera', 'envio.filtroEspera'),
  option('por-validar', 'envio.filtroPorValidar'),
]

/** Formulário de notificação do organizador. */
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

/** Campos validados no formulário. */
export type CampoNotificacaoOrg = 'type' | 'title' | 'message' | 'recipients' | 'sendAt'

/** Mensagem de erro por campo. */
export type ErrosNotificacaoOrg = Partial<Record<CampoNotificacaoOrg, string>>

/** Ordem dos campos, usada para mostrar o primeiro erro. */
export const CAMPOS_NOTIFICACAO_ORG: CampoNotificacaoOrg[] = ['type', 'title', 'message', 'recipients', 'sendAt']

/** Opção de destinatários: inscritos de um evento, membros de um grupo ou interessados num tema. */
export type DestinoOrg = {
  value: string
  label: string
  name: string
  kind: 'evento' | 'grupo' | 'interesse'
  count: number
  interest?: string
}

/** Formulário vazio para uma nova notificação. */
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

/** Públicos que o organizador pode usar. */
type AudienciaOrg = Extract<Audiencia, { kind: 'inscritos' } | { kind: 'membros' } | { kind: 'interesse' }>

/** Converte o valor do select (`evento:id`, `grupo:id` ou `interesse:id:tema`) num público. */
function audienciaDe(recipients: string, filter: FiltroInscritos): AudienciaOrg | null {
  // O valor do select tem a forma `tipo:id` ou `interesse:idDoEvento:tema`.
  const [kind, id, ...rest] = recipients.split(':')
  if (!id) return null
  if (kind === 'evento') return { kind: 'inscritos', eventId: id, statuses: ESTADOS_POR_FILTRO[filter] }
  if (kind === 'grupo') return { kind: 'membros', groupId: id }
  // Volta a juntar o tema, caso tenha `:` no nome.
  const interest = rest.join(':')
  if (kind === 'interesse' && interest) return { kind: 'interesse', interest, eventId: id }
  return null
}

/** Valor do select para "interessados num tema que ainda não se inscreveram no evento". */
function destinoDeInteresse(eventId: string, interest: string): string {
  return `interesse:${eventId}:${interest}`
}

/** Número de destinatários de um público; 0 se o organizador não tiver permissão. */
function contar(db: AppData, sender: User, audience: Audiencia): number {
  try {
    // Sem permissão para esse público, conta 0 em vez de mostrar erro.
    return resolveAudience(db, sender, audience).users.length
  } catch {
    return 0
  }
}

/** Eventos do organizador que ainda não terminaram. */
function eventosDoOrganizador(db: AppData, sender: User, reference: string): AcademicEvent[] {
  return db.events
    .filter(
      (event) =>
        event.createdBy === sender.id &&
        (event.status === 'publicado' || event.status === 'pendente') &&
        event.date >= reference.slice(0, 10),
    )
    .sort((a, b) => toTime(a.date) - toTime(b.date))
}

/** Opções de destinatários do organizador, com o número de pessoas em cada. */
export function destinosDoOrganizador(db: AppData, sender: User, filter: FiltroInscritos, reference = now()): DestinoOrg[] {
  const ownEvents = eventosDoOrganizador(db, sender, reference)
  // Uma opção por evento (inscritos), com o número de pessoas segundo o filtro.
  const events = ownEvents.map((event) => {
      const count = contar(db, sender, { kind: 'inscritos', eventId: event.id, statuses: ESTADOS_POR_FILTRO[filter] })
      return {
        value: `evento:${event.id}`,
        label: t('envio.destInscritosEm', { title: event.title, count: numero(count) }),
        name: event.title,
        kind: 'evento' as const,
        count,
      }
    })
  // Uma opção por interesse de cada evento publicado, só se houver alguém por convidar.
  const interested = ownEvents
    .filter((event) => event.status === 'publicado')
    .flatMap((event) =>
      (event.interests ?? []).map((interest) => {
        const count = contar(db, sender, { kind: 'interesse', interest, eventId: event.id })
        return {
          value: destinoDeInteresse(event.id, interest),
          label: t('envio.destInteressadosEm', {
            interest: interestLabel(interest),
            title: event.title,
            count: numero(count),
          }),
          name: event.title,
          kind: 'interesse' as const,
          count,
          interest,
        }
      }),
    )
    .filter((item) => item.count > 0)
  // Uma opção por grupo ativo gerido pelo organizador.
  const groups = db.groups
    .filter((group) => group.managerId === sender.id && group.status === 'ativo')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
    .map((group) => {
      const count = contar(db, sender, { kind: 'membros', groupId: group.id })
      return {
        value: `grupo:${group.id}`,
        label: t('envio.destMembrosDe', { name: group.name, count: numero(count) }),
        name: group.name,
        kind: 'grupo' as const,
        count,
      }
    })
  return [...events, ...interested, ...groups]
}

/** Quantas pessoas vão receber a notificação com as escolhas atuais. */
export function alcanceOrg(db: AppData, sender: User, form: NotificacaoOrgForm): number {
  const audience = audienciaDe(form.recipients, form.filter)
  return audience ? contar(db, sender, audience) : 0
}

/** Valida o formulário: tipo, título, destinatários e data de envio no futuro. */
export function validarNotificacaoOrg(form: NotificacaoOrgForm): ErrosNotificacaoOrg {
  const errors: ErrosNotificacaoOrg = {}
  const title = form.title.trim()
  if (!form.type) errors.type = t('envio.erroTipo')
  if (!title) errors.title = t('envio.erroTitulo')
  else if (title.length > TITULO_MAX) errors.title = t('envio.erroTituloLongo', { max: TITULO_MAX })
  if (!form.message.trim()) errors.message = t('envio.erroMensagem')
  if (!audienciaDe(form.recipients, form.filter)) errors.recipients = t('envio.erroDestinatarios')
  // A data só é obrigatória quando o envio é agendado.
  if (form.when === 'agendar') {
    if (!form.sendAt) errors.sendAt = t('envio.erroData')
    else if (form.sendAt <= now()) errors.sendAt = t('envio.erroDataPassada')
  }
  return errors
}

/** Converte o formulário nos dados esperados por `enviarNotificacao`. */
export function paraNotificacaoOrg(form: NotificacaoOrgForm): NovaNotificacao {
  const audience = audienciaDe(form.recipients, form.filter)
  // Converte o tipo do formulário no tipo de envio usado nos dados.
  const type = TIPOS_NOTIFICACAO_ORG.find((item) => item.value === form.type)?.type
  if (!type || !audience) throw new Error(t('envio.completaCampos'))
  return {
    title: form.title,
    message: form.message,
    type,
    audience,
    channel: form.channel,
    sendAt: form.when === 'agendar' ? form.sendAt : undefined,
    link:
      audience.kind === 'membros'
        ? { type: 'group', id: audience.groupId }
        : audience.eventId
          ? { type: 'event', id: audience.eventId }
          : null,
  }
}

/** Formulário já preenchido para divulgar um evento aos estudantes interessados que ainda não se inscreveram. */
export function formularioParaDivulgar(
  db: AppData,
  sender: User,
  eventId: string | null,
  reference = now(),
): NotificacaoOrgForm {
  const form = formularioNotificacaoOrgVazio()
  const event = eventId ? eventosDoOrganizador(db, sender, reference).find((item) => item.id === eventId) : undefined
  // Evento inexistente ou de outro organizador: formulário vazio.
  if (!event) return form
  // Usa o primeiro interesse do evento que ainda tenha estudantes por convidar.
  const interest =
    event.status === 'publicado'
      ? event.interests?.find((item) => contar(db, sender, { kind: 'interesse', interest: item, eventId: event.id }) > 0)
      : undefined
  const when = joinMeta(formatDate(event.date), formatTime(event.date), event.location)
  // Sem interessados por convidar, prepara um lembrete aos inscritos.
  return {
    ...form,
    type: 'outro',
    recipients: interest ? destinoDeInteresse(event.id, interest) : `evento:${event.id}`,
    // O rascunho sai no idioma do ecrã; o organizador pode editá-lo antes de enviar.
    title: t('envio.rascunhoTitulo', { title: event.title }).slice(0, TITULO_MAX),
    message: interest
      ? t('envio.rascunhoInteresse', { title: event.title, when })
      : t('envio.rascunhoLembrete', { title: event.title, when }),
  }
}

/** Corta a mensagem para a pré-visualização. */
export function resumoDaMensagem(message: string, max = 70): string {
  const text = message.trim()
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}
