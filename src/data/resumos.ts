import type {
  AcademicEvent,
  AppData,
  Broadcast,
  CampusLocation,
  Group,
  GroupStatus,
  Opportunity,
  User,
} from '../types'
import type { BadgeTone } from '../components/ui/Badge'
import { EVENT_STATUS, ROLE_LABELS, USER_STATUS } from '../components/ui/status'
import { formatDate, formatTime } from '../utils/format'
import { FREQUENCY_OPTIONS, horarioLabel } from './formularioGrupo'
import { PERMISSION_GROUPS } from './formularioUtilizador'
import { BROADCAST_STATUS } from './notificacoesAdmin'
import { OPPORTUNITY_STATUS } from './oportunidadesAdmin'
import { IDIOMAS } from './perfilStaff'

export type LinhaResumo = { label: string; value: string }

export type EstadoResumo = { label: string; tone: BadgeTone }

export type ResumoGravado = { status?: EstadoResumo; rows: LinhaResumo[] }

export type Alteracao = { label: string; before: string; after: string }

const VAZIO = '—'

const GROUP_STATUS: Record<GroupStatus, EstadoResumo> = {
  ativo: { label: 'Ativo', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  rascunho: { label: 'Rascunho', tone: 'warning' },
  arquivado: { label: 'Arquivado', tone: 'danger' },
}

const LOCATION_STATUS: Record<'publicado' | 'rascunho', EstadoResumo> = {
  publicado: { label: 'Publicado', tone: 'success' },
  rascunho: { label: 'Rascunho', tone: 'warning' },
}

const PERMISSION_LABELS = new Map(PERMISSION_GROUPS.flatMap((group) => group.items.map((item) => [item.value, item.label])))

function texto(value: string | null | undefined): string {
  const clean = value?.trim()
  return clean ? clean : VAZIO
}

function curto(value: string | null | undefined, max = 90): string {
  const clean = texto(value).replace(/\s+/g, ' ')
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

function lista(values: (string | null | undefined | false)[] | undefined): string {
  const items = (values ?? []).filter((value): value is string => Boolean(value))
  return items.length > 0 ? items.join(', ') : VAZIO
}

function simNao(value: boolean | undefined): string {
  return value ? 'Sim' : 'Não'
}

function numeroOu(value: number | null | undefined, fallback: string): string {
  return value === null || value === undefined ? fallback : String(value)
}

function linhas(entries: [string, string][]): LinhaResumo[] {
  return entries.map(([label, value]) => ({ label, value }))
}

function nomeDe(db: AppData, userId: string | null | undefined): string {
  if (!userId) return VAZIO
  return db.users.find((user) => user.id === userId)?.name ?? VAZIO
}

function dataEHora(date: string, end?: string): string {
  const start = formatTime(date)
  return `${formatDate(date)} · ${end ? `${start}–${end}` : start}`
}

export function resumoEvento(event: AcademicEvent): ResumoGravado {
  return {
    status: EVENT_STATUS[event.status],
    rows: linhas([
      ['Título', texto(event.title)],
      ['Tipo', texto(event.typeLabel)],
      ['Organizador', texto(event.organizer)],
      ['Data', dataEHora(event.date, event.endTime)],
      ['Local', texto(event.location)],
      ['Vagas', numeroOu(event.capacity, 'Sem limite')],
      ['Inscrições até', event.registrationDeadline ? formatDate(event.registrationDeadline) : VAZIO],
      [
        'Opções',
        lista([
          event.certificate && 'Certificado',
          (event.requiresValidation ?? true) && 'Validação manual',
          event.reminder24h && 'Lembrete 24 h antes',
        ]),
      ],
      ['Imagem de capa', texto(event.cover?.fileName)],
      ['Descrição', curto(event.description)],
    ]),
  }
}

function encontros(group: Group): string {
  const meeting = group.meeting
  if (!meeting) return VAZIO
  const when =
    horarioLabel({ frequency: meeting.frequency, weekday: String(meeting.weekday), time: meeting.time }) ??
    FREQUENCY_OPTIONS.find((option) => option.value === meeting.frequency)?.label
  return lista([when, meeting.online ? 'Online' : meeting.location])
}

export function resumoGrupo(db: AppData, group: Group): ResumoGravado {
  return {
    status: GROUP_STATUS[group.status],
    rows: linhas([
      ['Nome', texto(group.name)],
      ['Tipo', texto(group.typeLabel)],
      ['Responsável', nomeDe(db, group.managerId)],
      ['Tema', texto(group.topic ?? group.course)],
      ['Acesso', texto(group.accessLabel)],
      ['Visibilidade', group.visibility === 'convite' ? 'Só por convite' : 'Público'],
      ['Encontros', encontros(group)],
      ['Limite de membros', numeroOu(group.memberLimit, 'Sem limite')],
      ['Email de contacto', texto(group.contactEmail)],
      ['Sede', group.headquartersId ? texto(db.locations.find((item) => item.id === group.headquartersId)?.name) : 'Sem sede'],
      ['Etiquetas', lista(group.tags)],
      ['Descrição', curto(group.description)],
    ]),
  }
}

export function resumoUtilizador(db: AppData, user: User): ResumoGravado {
  const specific: [string, string][] =
    user.role === 'estudante'
      ? [
          ['Curso', texto(user.course)],
          ['Ano', `${user.year}.º ano`],
          ['Estudante internacional', simNao(user.international)],
          ['Interesses', lista(user.interests)],
        ]
      : [
          ['Entidade', texto(user.entity)],
          ['Cargo', texto(user.position)],
          ['Permissões', lista((user.permissions ?? []).map((permission) => PERMISSION_LABELS.get(permission)))],
          ['Âmbito', texto(user.scopeGroupId ? db.groups.find((group) => group.id === user.scopeGroupId)?.name : 'Toda a plataforma')],
        ]
  return {
    status: USER_STATUS[user.status],
    rows: linhas([
      ['Nome', texto(user.name)],
      ['Email', texto(user.email)],
      ['Perfil', ROLE_LABELS[user.role]],
      ...specific,
      ['Acesso válido até', user.validUntil ? formatDate(user.validUntil) : 'Sem data de fim'],
    ]),
  }
}

export function resumoPerfil(user: User): ResumoGravado {
  const language = IDIOMAS.find((option) => option.value === user.language)?.label
  const prefs = user.notificationPrefs
  const notifications = prefs
    ? lista([prefs.app !== false && 'Na app', prefs.email && 'Por email'])
    : VAZIO
  const specific: [string, string][] =
    user.role === 'estudante'
      ? [
          ['Curso', texto(user.course)],
          ['Ano', `${user.year}.º ano`],
          ['Estudante internacional', simNao(user.international)],
          ['Interesses', lista(user.interests)],
        ]
      : [
          ['Cargo', texto(user.position)],
          ['Entidade', texto(user.entity)],
          ['Contacto', texto(user.contact)],
          ['LinkedIn', texto(user.linkedin)],
          ['Bio', curto(user.bio)],
          ['Perfil visível', simNao(user.privacy?.visible ?? true)],
          ['Mostrar contacto', simNao(user.privacy?.showContact ?? true)],
        ]
  return {
    rows: linhas([
      ['Nome', texto(user.name)],
      ['Email', texto(user.email)],
      ...specific,
      ['Foto', user.avatar ? 'Com foto' : 'Sem foto'],
      ['Idioma', texto(language)],
      ['Notificações', notifications],
    ]),
  }
}

export function resumoLocal(db: AppData, location: CampusLocation): ResumoGravado {
  const parent = location.parentId ? db.locations.find((item) => item.id === location.parentId)?.name : null
  const schedule =
    location.opens && location.closes
      ? lista([location.days?.join(', '), `${location.opens}–${location.closes}`])
      : texto(location.hours)
  return {
    status: LOCATION_STATUS[location.status ?? 'publicado'],
    rows: linhas([
      ['Nome', texto(location.name)],
      ['Categoria', texto(location.categoryLabel)],
      ['Código', texto(location.code)],
      ['Edifício', texto(parent ?? location.building)],
      ['Piso', texto(location.floor)],
      ['Capacidade', numeroOu(location.capacity, VAZIO)],
      ['Horário', schedule],
      ['Acessibilidade', lista(location.amenities)],
      ['Visível no mapa', simNao(location.visible ?? true)],
      ['Pode receber eventos', simNao(location.eventVenue)],
      ['Descrição', curto(location.description)],
    ]),
  }
}

export function resumoOportunidade(opportunity: Opportunity): ResumoGravado {
  return {
    status: OPPORTUNITY_STATUS[opportunity.status],
    rows: linhas([
      ['Título', texto(opportunity.title)],
      ['Tipo', texto(opportunity.typeLabel)],
      ['Entidade', texto(opportunity.entity)],
      ['Prazo', opportunity.deadline ? formatDate(opportunity.deadline) : VAZIO],
      ['Duração', texto(opportunity.details.duration)],
      ['Local', texto(opportunity.details.location)],
      ['Público-alvo', lista(opportunity.audience)],
      ['Link de candidatura', texto(opportunity.applyUrl)],
      ['Resumo', curto(opportunity.summary)],
    ]),
  }
}

export function resumoNotificacao(broadcast: Broadcast): ResumoGravado {
  return {
    status: BROADCAST_STATUS[broadcast.status],
    rows: linhas([
      ['Título', texto(broadcast.title)],
      ['Tipo', texto(broadcast.typeLabel)],
      ['Destinatários', `${texto(broadcast.audience)} (${broadcast.recipients})`],
      ['Canal', texto(broadcast.channelLabel)],
      ['Envio', dataEHora(broadcast.sendAt)],
      ['Mensagem', curto(broadcast.message)],
    ]),
  }
}

export function alteracoes(before: ResumoGravado, after: ResumoGravado): Alteracao[] {
  const changes: Alteracao[] = []
  if (before.status && after.status && before.status.label !== after.status.label) {
    changes.push({ label: 'Estado', before: before.status.label, after: after.status.label })
  }
  const previous = new Map(before.rows.map((row) => [row.label, row.value]))
  after.rows.forEach((row) => {
    const old = previous.get(row.label) ?? VAZIO
    if (old !== row.value) changes.push({ label: row.label, before: old, after: row.value })
  })
  return changes
}
