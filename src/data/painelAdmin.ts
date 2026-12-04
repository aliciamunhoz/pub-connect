import type { AcademicEvent, AppData, Broadcast, Group, GroupType, StaffUser, User } from '../types'
import { formatDate, formatRelative, formatTime, joinMeta, toTime } from '../utils/format'
import { aprovarEvento } from './admin'
import { occupancy } from './agenda'
import { loadDb, saveDb } from './store'
import { DEFAULT_PERMISSIONS, registarHistorico } from './formularioUtilizador'
import { pushNotification, requireRole } from './utils'

const DAY = 86400000

export type KpiAdmin = { label: string; value: string; note: string }

export type TipoPedido = 'evento' | 'grupo' | 'permissao'

export type PedidoAprovacao = {
  id: string
  kind: TipoPedido
  targetId: string
  title: string
  name: string
  meta: string
  submittedAt?: string
}

export type SugestaoAdmin = { id: string; title: string; meta: string; action: string; to: string }

export const MOTIVOS_RECUSA = [
  'Informação insuficiente no pedido',
  'Data ou local indisponível',
  'Sobreposição com outro evento ou grupo',
  'Não cumpre as regras da plataforma',
  'Outro motivo',
].map((value) => ({ value, label: value }))

const ARTIGO: Record<GroupType, string> = {
  'grupo-estudo': 'o',
  nucleo: 'o',
  associacao: 'a',
  clube: 'o',
}

export function saudacao(reference = new Date()): string {
  const hour = reference.getHours()
  if (hour >= 6 && hour < 12) return 'Bom dia'
  if (hour >= 12 && hour < 20) return 'Boa tarde'
  return 'Boa noite'
}

function plural(count: number, one: string, many: string) {
  return count === 1 ? one : many.replace('{n}', String(count))
}

export function kpisAdmin(db: AppData, reference = new Date()): KpiAdmin[] {
  const active = db.users.filter((user) => user.status === 'ativo')
  const students = active.filter((user) => user.role === 'estudante').length
  const staff = active.length - students

  const month = reference.getMonth()
  const year = reference.getFullYear()
  const thisMonth = db.events.filter((event) => {
    if (event.status === 'rascunho' || event.status === 'cancelado') return false
    const date = new Date(toTime(event.date))
    return date.getMonth() === month && date.getFullYear() === year
  }).length
  const awaiting = db.events.filter((event) => event.status === 'pendente').length

  const pending = db.registrations.filter((item) => item.status === 'pendente')
  const pendingEvents = new Set(pending.map((item) => item.eventId)).size

  const today = new Date(year, month, reference.getDate()).getTime()
  const opportunities = db.opportunities.filter((item) => item.status === 'ativa')
  const closing = opportunities.filter((item) => {
    const deadline = toTime(`${item.deadline}T23:59`)
    return deadline >= today && deadline < today + 7 * DAY
  }).length

  return [
    {
      label: 'Utilizadores ativos',
      value: active.length.toLocaleString('pt-PT'),
      note: joinMeta(plural(students, '1 estudante', '{n} estudantes'), `${staff} staff`),
    },
    {
      label: 'Eventos este mês',
      value: String(thisMonth),
      note: awaiting === 0 ? 'nenhum a aguardar aprovação' : `${awaiting} a aguardar aprovação`,
    },
    {
      label: 'Inscrições pendentes',
      value: String(pending.length),
      note: pending.length === 0 ? 'tudo validado' : plural(pendingEvents, 'em 1 evento', 'em {n} eventos'),
    },
    {
      label: 'Oportunidades ativas',
      value: String(opportunities.length),
      note: closing === 0 ? 'nenhuma termina esta semana' : plural(closing, '1 termina esta semana', '{n} terminam esta semana'),
    },
  ]
}

export function proximosEventosAdmin(db: AppData, reference = Date.now(), limit = 4): AcademicEvent[] {
  return db.events
    .filter((event) => (event.status === 'publicado' || event.status === 'pendente') && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
    .slice(0, limit)
}

export function ultimasEnviadas(db: AppData, limit = 4): Broadcast[] {
  return db.broadcasts
    .filter((item) => item.status !== 'agendada')
    .sort((a, b) => toTime(b.sendAt) - toTime(a.sendAt))
    .slice(0, limit)
}

export function quandoEnviada(broadcast: Broadcast, reference = new Date()): string {
  if (toTime(broadcast.sendAt) <= reference.getTime()) return formatRelative(broadcast.sendAt, reference)
  return joinMeta(formatDate(broadcast.sendAt), formatTime(broadcast.sendAt))
}

export function enviadaRecente(broadcast: Broadcast, reference = Date.now()): boolean {
  return toTime(broadcast.sendAt) >= reference - 3 * DAY
}

export function requerente(db: AppData, group: Group): User | undefined {
  const id = group.requestedBy ?? group.managerId
  return db.users.find((user) => user.id === id)
}

function quando(submittedAt: string | undefined) {
  return submittedAt ? formatRelative(submittedAt) : null
}

export function pedidosAprovacao(db: AppData): PedidoAprovacao[] {
  const events: PedidoAprovacao[] = db.events
    .filter((event) => event.status === 'pendente')
    .map((event) => ({
      id: `evento:${event.id}`,
      kind: 'evento',
      targetId: event.id,
      name: event.title,
      title: `Evento: ${event.title}`,
      meta: joinMeta(event.organizer, quando(event.submittedAt)),
      submittedAt: event.submittedAt,
    }))

  const groups: PedidoAprovacao[] = db.groups
    .filter((group) => group.status === 'pendente')
    .map((group) => {
      const user = requerente(db, group)
      if (user?.status === 'pedido-pendente') {
        return {
          id: `permissao:${group.id}`,
          kind: 'permissao',
          targetId: group.id,
          name: user.name,
          title: `Permissão de organizador: ${user.name}`,
          meta: joinMeta(`Pedido para criar ${ARTIGO[group.type]} ${group.name}`, quando(group.submittedAt)),
          submittedAt: group.submittedAt,
        }
      }
      return {
        id: `grupo:${group.id}`,
        kind: 'grupo',
        targetId: group.id,
        name: group.name,
        title: `Grupo: ${group.name}`,
        meta: joinMeta(user?.name ?? group.typeLabel, quando(group.submittedAt)),
        submittedAt: group.submittedAt,
      }
    })

  return [...events, ...groups].sort(
    (a, b) => (b.submittedAt ? toTime(b.submittedAt) : 0) - (a.submittedAt ? toTime(a.submittedAt) : 0),
  )
}

function promoverAOrganizador(db: AppData, user: User, group: Group, by: string): User {
  if (user.role !== 'estudante') {
    user.status = 'ativo'
    registarHistorico(user, 'Pedido de permissão aprovado', by)
    return user
  }
  const staff: StaffUser = {
    id: user.id,
    role: 'organizador',
    roleLabel: 'Organizador',
    name: user.name,
    initials: user.initials,
    email: user.email,
    status: 'ativo',
    language: user.language,
    interests: user.interests,
    notificationPrefs: user.notificationPrefs,
    permissions: [...DEFAULT_PERMISSIONS.organizador],
    scopeGroupId: group.id,
    validUntil: user.validUntil ?? null,
    createdAt: user.createdAt,
    history: [...(user.history ?? [])],
    entity: group.name,
    position: 'Responsável',
    bio: '',
    contact: '',
    linkedin: '',
  }
  registarHistorico(staff, 'Pedido de permissão aprovado · papel alterado para Organizador', by)
  db.users[db.users.indexOf(user)] = staff
  return staff
}

export async function aprovarPedido(adminId: string, pedido: PedidoAprovacao): Promise<void> {
  if (pedido.kind === 'evento') {
    await aprovarEvento(adminId, pedido.targetId)
    return
  }

  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const group = db.groups.find((item) => item.id === pedido.targetId)
  if (!group || group.status !== 'pendente') throw new Error('Este pedido já não está a aguardar aprovação.')

  const user = requerente(db, group)
  group.status = 'ativo'
  if (user) {
    const manager = pedido.kind === 'permissao' ? promoverAOrganizador(db, user, group, admin.name) : user
    if (!group.managerId) group.managerId = manager.id
    if (!group.memberIds.includes(manager.id)) {
      group.memberIds.push(manager.id)
      group.membersCount += 1
    }
    pushNotification(
      db,
      manager.id,
      pedido.kind === 'permissao'
        ? `Permissão de organizador aprovada: ${group.name}`
        : `Grupo “${group.name}” aprovado e publicado`,
      'aprovacoes',
      'Aprovações',
      { type: 'group', id: group.id },
    )
  }

  saveDb(db)
}

export type Recusa = { motivo: string; mensagem: string; notificar: boolean }

export async function recusarPedido(adminId: string, pedido: PedidoAprovacao, recusa: Recusa): Promise<boolean> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const motivo = recusa.motivo.trim()
  if (!motivo) throw new Error('Indica o motivo da recusa.')
  const detalhe = joinMeta(motivo, recusa.mensagem.trim())

  if (pedido.kind === 'evento') {
    const event = db.events.find((item) => item.id === pedido.targetId)
    if (!event || event.status !== 'pendente') throw new Error('Este pedido já não está a aguardar aprovação.')
    event.status = 'rascunho'
    const notified = recusa.notificar && !!event.createdBy
    if (notified && event.createdBy) {
      pushNotification(db, event.createdBy, `Evento “${event.title}” recusado: ${detalhe}`, 'aprovacoes', 'Aprovações', {
        type: 'event',
        id: event.id,
      })
    }
    saveDb(db)
    return notified
  }

  const group = db.groups.find((item) => item.id === pedido.targetId)
  if (!group || group.status !== 'pendente') throw new Error('Este pedido já não está a aguardar aprovação.')
  const user = requerente(db, group)
  group.status = 'rascunho'
  if (user?.status === 'pedido-pendente') {
    user.status = 'ativo'
    registarHistorico(user, `Pedido de permissão recusado · ${motivo}`, admin.name)
  }
  if (recusa.notificar && user) {
    pushNotification(
      db,
      user.id,
      pedido.kind === 'permissao'
        ? `Permissão de organizador recusada: ${detalhe}`
        : `Grupo “${group.name}” recusado: ${detalhe}`,
      'aprovacoes',
      'Aprovações',
      null,
    )
  }
  saveDb(db)
  return recusa.notificar && !!user
}

export function sugestoesAdmin(db: AppData, reference = Date.now()): SugestaoAdmin[] {
  const suggestions: SugestaoAdmin[] = []

  const busiest = proximosEventosAdmin(db, reference, Infinity)
    .filter((event) => event.status === 'publicado' && event.capacity !== null)
    .sort((a, b) => occupancy(b) - occupancy(a))[0]
  if (busiest && occupancy(busiest) >= 75) {
    suggestions.push({
      id: 'capacidade',
      title: `${busiest.title} a ${occupancy(busiest)}% da capacidade`,
      meta:
        busiest.waitlist > 0
          ? `${plural(busiest.waitlist, '1 pessoa', '{n} pessoas')} em lista de espera · considera aumentar as vagas`
          : 'Considera aumentar as vagas',
      action: 'Editar evento',
      to: `/admin/eventos/${encodeURIComponent(busiest.id)}/editar`,
    })
  }

  const international = db.users.filter(
    (user) => user.role === 'estudante' && user.status === 'ativo' && user.international,
  ).length
  if (international > 0) {
    suggestions.push({
      id: 'internacionais',
      title: plural(international, '1 estudante internacional na plataforma', '{n} estudantes internacionais na plataforma'),
      meta: 'Enviar guia de boas-vindas e mapa do campus',
      action: 'Enviar boas-vindas',
      to: '/admin/notificacoes/nova',
    })
  }

  const counts = new Map<string, number>()
  for (const user of db.users) {
    if (user.role !== 'estudante') continue
    for (const interest of user.interests ?? []) counts.set(interest, (counts.get(interest) ?? 0) + 1)
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  if (top) {
    suggestions.push({
      id: 'interesse',
      title: `Interesse em “${top[0]}” lidera (${plural(top[1], '1 estudante', '{n} estudantes')})`,
      meta: 'Publicar mais oportunidades nesta área',
      action: 'Publicar oportunidade',
      to: '/admin/oportunidades/nova',
    })
  }

  return suggestions
}
