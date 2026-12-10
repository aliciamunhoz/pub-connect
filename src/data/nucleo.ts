import type { AcademicEvent, AppData, Group, GroupAccess, GroupType, GroupVisibility, JoinRequest, StudentUser, User } from '../types'
import { toTime } from '../utils/format'
import { normalizeText } from './agenda'
import { GROUP_TYPE_LABELS, iniciaisDoGrupo } from './formularioGrupo'
import { isOwnGroup } from './gruposOrganizador'
import { isOwnEvent } from './organizador'
import { loadDb, saveDb } from './store'
import { pushNotification, requireRole } from './utils'

/** Separadores da página de gestão de um grupo. */
export type SeparadorNucleo = 'pedidos' | 'eventos'

/** Rótulos dos separadores. */
export const SEPARADORES_NUCLEO: { value: SeparadorNucleo; label: string }[] = [
  { value: 'pedidos', label: 'Pedidos e Membros' },
  { value: 'eventos', label: 'Eventos do Núcleo' },
]

/** Valida o separador lido do URL. */
export function isSeparadorNucleo(value: string | null): value is SeparadorNucleo {
  return SEPARADORES_NUCLEO.some((item) => item.value === value)
}

/** Pedido de adesão com o estudante que o fez. */
export type PedidoAdesao = {
  request: JoinRequest
  user: StudentUser
}

/** Grupo ativo que o utilizador gere, se existir. */
export function grupoGerido(db: AppData, user: User, groupId: string): Group | null {
  const group = db.groups.find((item) => item.id === groupId)
  return group && group.status === 'ativo' && isOwnGroup(user, group) ? group : null
}

/** Pedidos de adesão por decidir. */
export function pedidosPendentes(db: AppData, group: Group): PedidoAdesao[] {
  return group.joinRequests
    .filter((request) => request.status === 'pendente')
    .map((request) => ({ request, user: db.users.find((item) => item.id === request.userId) }))
    .filter((row): row is PedidoAdesao => row.user?.role === 'estudante')
    .sort((a, b) => toTime(b.request.requestedAt) - toTime(a.request.requestedAt))
}

/** Membros estudantes do grupo. */
export function membrosConhecidos(db: AppData, group: Group): StudentUser[] {
  return group.memberIds
    .map((id) => db.users.find((item) => item.id === id))
    .filter((item): item is StudentUser => item?.role === 'estudante')
}

/** Eventos do grupo que o utilizador pode gerir. */
export function eventosDoNucleo(db: AppData, user: User, group: Group): AcademicEvent[] {
  return group.eventIds
    .map((id) => db.events.find((item) => item.id === id))
    .filter((event): event is AcademicEvent => !!event && isOwnEvent(user, event))
    .sort((a, b) => toTime(b.date) - toTime(a.date))
}

/** Há quanto tempo foi feito o pedido, ex.: "Pedido há 3 horas". */
export function tempoDoPedido(value: string, reference = new Date()): string {
  const minutes = Math.max(0, Math.round((reference.getTime() - toTime(value)) / 60000))
  if (minutes < 1) return 'Pedido agora'
  if (minutes < 60) return minutes === 1 ? 'Pedido há 1 minuto' : `Pedido há ${minutes} minutos`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? 'Pedido há 1 hora' : `Pedido há ${hours} horas`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'Pedido ontem' : `Pedido há ${days} dias`
}

/** Texto do número de membros (singular/plural). */
export function membrosLabel(count: number): string {
  return count === 1 ? '1 membro' : `${count} membros`
}

/** Texto do número de pedidos pendentes (singular/plural). */
export function pedidosLabel(count: number): string {
  return count === 1 ? '1 pedido pendente' : `${count} pedidos pendentes`
}

/** Decisão tomada sobre um pedido, guardada para a poder anular. */
export type DecisaoPedido = {
  groupId: string
  userId: string
  status: 'aceite' | 'recusado'
  notificationId: string
}

/** Encontra o grupo gerido e o pedido do estudante; erro se não houver permissão. */
function pedidoDoGrupo(db: AppData, managerId: string, groupId: string, studentId: string) {
  const user = requireRole(db, managerId, ['organizador', 'admin'])
  const group = grupoGerido(db, user, groupId)
  if (!group) throw new Error('Grupo não encontrado ou sem permissão.')
  const request = group.joinRequests.find((item) => item.userId === studentId)
  return { group, request }
}

/** Aceita ou recusa um pedido de adesão e avisa o estudante. Aceitar torna-o membro. */
export async function decidirPedido(
  managerId: string,
  groupId: string,
  studentId: string,
  status: DecisaoPedido['status'],
): Promise<DecisaoPedido> {
  const db = await loadDb()
  const { group, request } = pedidoDoGrupo(db, managerId, groupId, studentId)
  if (!request || request.status !== 'pendente') throw new Error('Este pedido já foi tratado.')

  request.status = status
  // Aceitar torna o estudante membro (sem duplicar se já estiver).
  if (status === 'aceite' && !group.memberIds.includes(studentId)) {
    group.memberIds.push(studentId)
    group.membersCount += 1
  }

  const title = status === 'aceite' ? `Pedido de adesão aceite: ${group.name}` : `Pedido de adesão recusado: ${group.name}`
  // Guarda a notificação na decisão, para o "Anular" a poder remover.
  const notification = pushNotification(db, studentId, title, 'aviso', 'Grupos', { type: 'group', id: group.id })
  saveDb(db)
  return { groupId: group.id, userId: studentId, status, notificationId: notification.id }
}

/** Anula uma decisão (botão "Anular" do toast), voltando a pôr o pedido como pendente. */
export async function desfazerPedido(managerId: string, decisao: DecisaoPedido): Promise<void> {
  const db = await loadDb()
  const { group, request } = pedidoDoGrupo(db, managerId, decisao.groupId, decisao.userId)
  // Se o pedido já mudou entretanto, não há nada a anular.
  if (!request || request.status !== decisao.status) return

  request.status = 'pendente'
  if (decisao.status === 'aceite' && group.memberIds.includes(decisao.userId)) {
    group.memberIds = group.memberIds.filter((id) => id !== decisao.userId)
    group.membersCount = Math.max(0, group.membersCount - 1)
  }
  db.notifications = db.notifications.filter((item) => item.id !== decisao.notificationId)
  saveDb(db)
}

/** Comprimento máximo da descrição do grupo. */
export const DESCRICAO_MAX = 200

/** Formulário de definições do grupo (nome, descrição, contacto, acesso e logótipo). */
export type DefinicoesForm = {
  name: string
  type: GroupType
  description: string
  contactEmail: string
  headquartersId: string
  access: GroupAccess
  visibility: GroupVisibility
  logo: string | null
}

/** Campos validados nas definições. */
export type CampoDefinicoes = 'name' | 'description' | 'contactEmail'

/** Mensagem de erro por campo. */
export type ErrosDefinicoes = Partial<Record<CampoDefinicoes, string>>

/** Preenche as definições a partir do grupo. */
export function definicoesDoGrupo(group: Group): DefinicoesForm {
  return {
    name: group.name,
    type: group.type,
    description: group.description,
    contactEmail: group.contactEmail ?? '',
    headquartersId: group.headquartersId ?? '',
    access: group.access,
    visibility: group.visibility ?? 'publico',
    logo: group.logo ?? null,
  }
}

/** Valida as definições: nome único, descrição e email de contacto. */
export function validarDefinicoes(db: AppData, group: Group, form: DefinicoesForm): ErrosDefinicoes {
  const errors: ErrosDefinicoes = {}
  const name = form.name.trim()
  if (!name) errors.name = 'Erro: indica o nome do núcleo ou comunidade'
  else if (name.length < 5) errors.name = 'Erro: o nome tem de ter pelo menos 5 caracteres'
  else if (
    db.groups.some(
      (item) => item.id !== group.id && item.status !== 'arquivado' && normalizeText(item.name) === normalizeText(name),
    )
  ) {
    errors.name = 'Erro: já existe um grupo com este nome'
  }
  if (form.description.trim().length > DESCRICAO_MAX) {
    errors.description = `Erro: a descrição não pode ter mais de ${DESCRICAO_MAX} caracteres`
  }
  const email = form.contactEmail.trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.contactEmail = 'Erro: o email não é válido'
  return errors
}

/** Rótulo do tipo de acesso. */
const ACCESS_LABELS: Record<GroupAccess, string> = {
  livre: 'Acesso livre para estudantes UPB',
  pedido: 'Adesão sujeita a aprovação',
}

/** Guarda as definições do grupo. */
export async function guardarDefinicoes(managerId: string, groupId: string, form: DefinicoesForm): Promise<Group> {
  const db = await loadDb()
  const user = requireRole(db, managerId, ['organizador', 'admin'])
  const group = grupoGerido(db, user, groupId)
  if (!group) throw new Error('Grupo não encontrado ou sem permissão.')
  const first = Object.values(validarDefinicoes(db, group, form))[0]
  if (first) throw new Error(first.replace(/^Erro: /, ''))

  if (group.name !== form.name.trim()) group.initials = iniciaisDoGrupo(form.name.trim())
  group.name = form.name.trim()
  group.type = form.type
  group.typeLabel = GROUP_TYPE_LABELS[form.type]
  group.description = form.description.trim()
  group.contactEmail = form.contactEmail.trim() || undefined
  group.headquartersId = form.headquartersId || null
  group.access = form.access
  group.accessLabel = ACCESS_LABELS[form.access]
  group.visibility = form.visibility
  if (form.logo) group.logo = form.logo
  else delete group.logo
  saveDb(db)
  return group
}

/** Regras do logótipo: formatos, tamanho máximo e tamanho final (quadrado). */
export const LOGO_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png'
export const LOGO_MAX_BYTES = 2 * 1024 * 1024
const LOGO_SIZE = 256

/** Valida o formato e o tamanho do logótipo. */
export function erroDoLogo(file: File): string | null {
  const byExtension = /\.(jpe?g|png)$/i.test(file.name)
  if (!['image/jpeg', 'image/png'].includes(file.type) && !byExtension) return 'Erro: formato não suportado. Usa PNG ou JPG.'
  if (file.size > LOGO_MAX_BYTES) return 'Erro: o logótipo tem mais de 2 MB.'
  return null
}

/** Recorta a imagem ao centro num quadrado e devolve-a como data URL. */
export function gerarLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const side = Math.min(image.naturalWidth, image.naturalHeight)
      const canvas = document.createElement('canvas')
      canvas.width = LOGO_SIZE
      canvas.height = LOGO_SIZE
      const context = canvas.getContext('2d')
      if (!context) {
        URL.revokeObjectURL(url)
        reject(new Error('Erro: não foi possível ler a imagem.'))
        return
      }
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, LOGO_SIZE, LOGO_SIZE)
      context.drawImage(
        image,
        (image.naturalWidth - side) / 2,
        (image.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        LOGO_SIZE,
        LOGO_SIZE,
      )
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Erro: não foi possível ler a imagem.'))
    }
    image.src = url
  })
}
