import type { AcademicEvent, AppData, Broadcast, Group, GroupType, StaffUser, User } from '../types'
import { groupTypeLabel, interestLabel } from '../i18n/labels'
import { option, t, tc } from '../i18n/translate'
import { formatDate, formatNumber, formatRelative, formatTime, joinMeta, toTime } from '../utils/format'
import { aprovarEvento } from './admin'
import { occupancy } from './agenda'
import { loadDb, saveDb } from './store'
import { DEFAULT_PERMISSIONS, registarHistorico } from './formularioUtilizador'
import { pushNotification, requireRole } from './utils'

/** Um dia em milissegundos. */
const DAY = 86400000

/** Indicador do painel do administrador. */
export type KpiAdmin = { label: string; value: string; note: string }

/** Tipos de pedido que o administrador aprova. */
export type TipoPedido = 'evento' | 'grupo' | 'permissao'

/** Pedido por aprovar (evento, grupo ou permissão), com os textos para a lista. */
export type PedidoAprovacao = {
  id: string
  kind: TipoPedido
  targetId: string
  title: string
  name: string
  meta: string
  submittedAt?: string
}

/** Sugestão de ação no painel do administrador. */
export type SugestaoAdmin = { id: string; title: string; meta: string; action: string; to: string }

/**
 * Motivos pré-definidos para recusar um pedido. O valor fica em português (vai para a notificação e o histórico);
 * o rótulo do select é traduzido no momento em que é lido.
 */
export const MOTIVOS_RECUSA = [
  option('Informação insuficiente no pedido', 'motivoRecusa.insuficiente'),
  option('Data ou local indisponível', 'motivoRecusa.indisponivel'),
  option('Sobreposição com outro evento ou grupo', 'motivoRecusa.sobreposicao'),
  option('Não cumpre as regras da plataforma', 'motivoRecusa.regras'),
  option('Outro motivo', 'motivoRecusa.outro'),
]

/** Artigo de cada tipo de grupo, para frases como "o núcleo" ou "a associação". */
const ARTIGO: Record<GroupType, string> = {
  'grupo-estudo': 'o',
  nucleo: 'o',
  associacao: 'a',
  clube: 'o',
}

/** "Bom dia", "Boa tarde" ou "Boa noite" conforme a hora, no idioma atual. */
export function saudacao(reference = new Date()): string {
  const hour = reference.getHours()
  if (hour >= 6 && hour < 12) return t('inicioAdmin.bomDia')
  if (hour >= 12 && hour < 20) return t('inicioAdmin.boaTarde')
  return t('inicioAdmin.boaNoite')
}

/** Indicadores do painel (no idioma atual): utilizadores ativos, eventos este mês e inscrições pendentes. */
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
      label: t('kpiAdmin.utilizadores'),
      value: formatNumber(active.length),
      note: joinMeta(
        tc(students, 'kpiAdmin.estudantes.um', 'kpiAdmin.estudantes.varios'),
        t('kpiAdmin.staff', { count: staff }),
      ),
    },
    {
      label: t('kpiAdmin.eventosMes'),
      value: String(thisMonth),
      note: awaiting === 0 ? t('kpiAdmin.nenhumAguardar') : t('kpiAdmin.aguardar', { count: awaiting }),
    },
    {
      label: t('kpiAdmin.inscricoesPendentes'),
      value: String(pending.length),
      note:
        pending.length === 0
          ? t('kpiAdmin.tudoValidado')
          : tc(pendingEvents, 'kpiAdmin.emEventos.um', 'kpiAdmin.emEventos.varios'),
    },
    {
      label: t('kpiAdmin.oportunidades'),
      value: String(opportunities.length),
      note:
        closing === 0
          ? t('kpiAdmin.nenhumaTermina')
          : tc(closing, 'kpiAdmin.terminam.um', 'kpiAdmin.terminam.varios'),
    },
  ]
}

/** Próximos eventos publicados ou pendentes. */
export function proximosEventosAdmin(db: AppData, reference = Date.now(), limit = 4): AcademicEvent[] {
  return db.events
    .filter((event) => (event.status === 'publicado' || event.status === 'pendente') && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
    .slice(0, limit)
}

/** Últimas notificações enviadas (sem as agendadas). */
export function ultimasEnviadas(db: AppData, limit = 4): Broadcast[] {
  return db.broadcasts
    .filter((item) => item.status !== 'agendada')
    .sort((a, b) => toTime(b.sendAt) - toTime(a.sendAt))
    .slice(0, limit)
}

/** Data relativa se já foi enviada, senão data e hora previstas. */
export function quandoEnviada(broadcast: Broadcast, reference = new Date()): string {
  if (toTime(broadcast.sendAt) <= reference.getTime()) return formatRelative(broadcast.sendAt, reference)
  return joinMeta(formatDate(broadcast.sendAt), formatTime(broadcast.sendAt))
}

/** Enviada nos últimos 3 dias. */
export function enviadaRecente(broadcast: Broadcast, reference = Date.now()): boolean {
  return toTime(broadcast.sendAt) >= reference - 3 * DAY
}

/** Quem pediu a criação do grupo. */
export function requerente(db: AppData, group: Group): User | undefined {
  const id = group.requestedBy ?? group.managerId
  return db.users.find((user) => user.id === id)
}

/** Há quanto tempo foi submetido o pedido. */
function quando(submittedAt: string | undefined) {
  return submittedAt ? formatRelative(submittedAt) : null
}

/** Todos os pedidos por aprovar (textos no idioma atual): eventos pendentes, grupos pendentes e pedidos de permissão. */
export function pedidosAprovacao(db: AppData): PedidoAprovacao[] {
  const events: PedidoAprovacao[] = db.events
    .filter((event) => event.status === 'pendente')
    .map((event) => ({
      id: `evento:${event.id}`,
      kind: 'evento',
      targetId: event.id,
      name: event.title,
      title: t('pedidoAdmin.evento', { name: event.title }),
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
          title: t('pedidoAdmin.permissao', { name: user.name }),
          // O artigo ("o"/"a") só é usado em português; em inglês o marcador não aparece no texto.
          meta: joinMeta(
            t('pedidoAdmin.paraCriar', { article: ARTIGO[group.type], name: group.name }),
            quando(group.submittedAt),
          ),
          submittedAt: group.submittedAt,
        }
      }
      return {
        id: `grupo:${group.id}`,
        kind: 'grupo',
        targetId: group.id,
        name: group.name,
        title: t('pedidoAdmin.grupo', { name: group.name }),
        meta: joinMeta(user?.name ?? groupTypeLabel(group), quando(group.submittedAt)),
        submittedAt: group.submittedAt,
      }
    })

  return [...events, ...groups].sort(
    (a, b) => (b.submittedAt ? toTime(b.submittedAt) : 0) - (a.submittedAt ? toTime(a.submittedAt) : 0),
  )
}

/** Ao aprovar um pedido de permissão, um estudante passa a organizador e a conta fica ativa. */
function promoverAOrganizador(db: AppData, user: User, group: Group, by: string): User {
  // Já é staff: basta ativar a conta.
  if (user.role !== 'estudante') {
    user.status = 'ativo'
    registarHistorico(user, 'Pedido de permissão aprovado', by)
    return user
  }
  // Um estudante passa a organizador: cria um utilizador de staff com os mesmos dados e as permissões por defeito.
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
  // Substitui o utilizador no mesmo sítio, mantendo o id (as inscrições e grupos continuam ligados).
  db.users[db.users.indexOf(user)] = staff
  return staff
}

/** Aprova um pedido: publica o evento ou ativa o grupo (promovendo o requerente, se for preciso). */
export async function aprovarPedido(adminId: string, pedido: PedidoAprovacao): Promise<void> {
  // Eventos têm a sua própria função de aprovação.
  if (pedido.kind === 'evento') {
    await aprovarEvento(adminId, pedido.targetId)
    return
  }

  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const group = db.groups.find((item) => item.id === pedido.targetId)
  if (!group || group.status !== 'pendente') throw new Error(t('pedidoAdmin.jaNaoAguarda'))

  const user = requerente(db, group)
  group.status = 'ativo'
  if (user) {
    // Num pedido de permissão, quem pediu passa a organizador e fica responsável pelo grupo.
    const manager = pedido.kind === 'permissao' ? promoverAOrganizador(db, user, group, admin.name) : user
    if (!group.managerId) group.managerId = manager.id
    // O responsável passa também a ser membro do grupo.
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

/** Motivo e mensagem de uma recusa, e se o requerente deve ser avisado. */
export type Recusa = { motivo: string; mensagem: string; notificar: boolean }

/** Recusa um pedido: o evento ou o grupo volta a rascunho e, se pedido, o requerente é avisado. */
export async function recusarPedido(adminId: string, pedido: PedidoAprovacao, recusa: Recusa): Promise<boolean> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const motivo = recusa.motivo.trim()
  if (!motivo) throw new Error(t('pedidoAdmin.indicaMotivo'))
  const detalhe = joinMeta(motivo, recusa.mensagem.trim())

  if (pedido.kind === 'evento') {
    const event = db.events.find((item) => item.id === pedido.targetId)
    if (!event || event.status !== 'pendente') throw new Error(t('pedidoAdmin.jaNaoAguarda'))
    // Recusar não apaga: o evento volta a rascunho para poder ser corrigido e submetido de novo.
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
  if (!group || group.status !== 'pendente') throw new Error(t('pedidoAdmin.jaNaoAguarda'))
  const user = requerente(db, group)
  group.status = 'rascunho'
  // A conta deixa de estar à espera e o histórico regista a recusa.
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

/** Sugestões de ação no painel, no idioma atual (eventos quase cheios, estudantes internacionais, interessados por avisar). */
export function sugestoesAdmin(db: AppData, reference = Date.now()): SugestaoAdmin[] {
  const suggestions: SugestaoAdmin[] = []

  const busiest = proximosEventosAdmin(db, reference, Infinity)
    .filter((event) => event.status === 'publicado' && event.capacity !== null)
    .sort((a, b) => occupancy(b) - occupancy(a))[0]
  if (busiest && occupancy(busiest) >= 75) {
    suggestions.push({
      id: 'capacidade',
      title: t('sugestaoAdmin.capacidade', { title: busiest.title, percent: occupancy(busiest) }),
      meta:
        busiest.waitlist > 0
          ? tc(busiest.waitlist, 'sugestaoAdmin.listaEspera.um', 'sugestaoAdmin.listaEspera.varios')
          : t('sugestaoAdmin.aumentarVagas'),
      action: t('sugestaoAdmin.editarEvento'),
      to: `/admin/eventos/${encodeURIComponent(busiest.id)}/editar`,
    })
  }

  const international = db.users.filter(
    (user) => user.role === 'estudante' && user.status === 'ativo' && user.international,
  ).length
  if (international > 0) {
    suggestions.push({
      id: 'internacionais',
      title: tc(international, 'sugestaoAdmin.internacionais.um', 'sugestaoAdmin.internacionais.varios'),
      meta: t('sugestaoAdmin.guia'),
      action: t('sugestaoAdmin.boasVindas'),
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
      title: tc(top[1], 'sugestaoAdmin.interesse.um', 'sugestaoAdmin.interesse.varios', {
        interest: interestLabel(top[0]),
      }),
      meta: t('sugestaoAdmin.maisOportunidades'),
      action: t('sugestaoAdmin.publicarOportunidade'),
      to: '/admin/oportunidades/nova',
    })
  }

  return suggestions
}
