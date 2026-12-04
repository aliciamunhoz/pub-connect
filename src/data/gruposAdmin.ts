import type { AppData, Group } from '../types'
import { joinMeta } from '../utils/format'
import { pedidosAprovacao, requerente } from './painelAdmin'
import type { PedidoAprovacao } from './painelAdmin'
import { loadDb, saveDb } from './store'
import { pushNotification, requireRole } from './utils'

export type PedidoCriacao = PedidoAprovacao & { group: Group; requester: string }

export function gruposDoAdmin(db: AppData): Group[] {
  return db.groups.filter((group) => group.status === 'ativo')
}

export function pedidosDeCriacao(db: AppData): PedidoCriacao[] {
  return pedidosAprovacao(db).flatMap((pedido) => {
    if (pedido.kind === 'evento') return []
    const group = db.groups.find((item) => item.id === pedido.targetId)
    if (!group) return []
    const user = requerente(db, group)
    return [
      {
        ...pedido,
        group,
        requester: joinMeta(user?.name, group.typeLabel),
      },
    ]
  })
}

export function adminGroupPath(groupId: string): string {
  return `/admin/grupos/${encodeURIComponent(groupId)}/editar`
}

export async function arquivarGrupo(adminId: string, groupId: string, avisar: boolean): Promise<Group> {
  const db = await loadDb()
  requireRole(db, adminId, ['admin'])
  const group = db.groups.find((item) => item.id === groupId)
  if (!group) throw new Error('Grupo não encontrado.')
  if (group.status !== 'ativo') throw new Error('Este grupo já não está ativo.')

  group.status = 'arquivado'
  if (avisar && group.managerId) {
    pushNotification(db, group.managerId, `Grupo “${group.name}” arquivado pela administração`, 'aprovacoes', 'Aprovações', null)
  }

  saveDb(db)
  return group
}
