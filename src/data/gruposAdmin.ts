import type { AppData, Group } from '../types'
import { groupTypeLabel } from '../i18n/labels'
import { t } from '../i18n/translate'
import { joinMeta } from '../utils/format'
import { pedidosAprovacao, requerente } from './painelAdmin'
import type { PedidoAprovacao } from './painelAdmin'
import { loadDb, saveDb } from './store'
import { pushNotification, requireRole } from './utils'

/** Pedido de criação de grupo com o grupo e o nome de quem pediu. */
export type PedidoCriacao = PedidoAprovacao & { group: Group; requester: string }

/** Grupos ativos, mostrados na lista do administrador. */
export function gruposDoAdmin(db: AppData): Group[] {
  return db.groups.filter((group) => group.status === 'ativo')
}

/** Pedidos de aprovação que são criações de grupos. */
export function pedidosDeCriacao(db: AppData): PedidoCriacao[] {
  return pedidosAprovacao(db).flatMap((pedido) => {
    // Eventos têm a sua própria lista; aqui só entram pedidos de grupos.
    if (pedido.kind === 'evento') return []
    const group = db.groups.find((item) => item.id === pedido.targetId)
    if (!group) return []
    const user = requerente(db, group)
    return [
      {
        ...pedido,
        group,
        requester: joinMeta(user?.name, groupTypeLabel(group)),
      },
    ]
  })
}

/** Caminho de edição de um grupo no admin. */
export function adminGroupPath(groupId: string): string {
  return `/admin/grupos/${encodeURIComponent(groupId)}/editar`
}

/** Arquiva um grupo, tirando-o da listagem dos estudantes. */
export async function arquivarGrupo(adminId: string, groupId: string, avisar: boolean): Promise<Group> {
  const db = await loadDb()
  requireRole(db, adminId, ['admin'])
  const group = db.groups.find((item) => item.id === groupId)
  if (!group) throw new Error(t('erro.grupoNaoEncontrado'))
  if (group.status !== 'ativo') throw new Error(t('erro.grupoNaoAtivo'))

  // Arquivar não apaga: membros, sessões e histórico mantêm-se.
  group.status = 'arquivado'
  // O responsável só é avisado se o administrador o pediu.
  if (avisar && group.managerId) {
    pushNotification(db, group.managerId, `Grupo “${group.name}” arquivado pela administração`, 'aprovacoes', 'Aprovações', null)
  }

  saveDb(db)
  return group
}
