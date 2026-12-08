import type { AppData, User } from '../types'
import { formatDate, formatRelative, toTime } from '../utils/format'
import { normalizeText } from './agenda'
import { pedidosAprovacao, requerente } from './painelAdmin'
import type { PedidoAprovacao } from './painelAdmin'
import { csvCell } from './utilizadores'

export type PedidoPermissao = {
  pedido: PedidoAprovacao
  user: User
  tipo: string
  ambito: string
  submittedAt?: string
}

export function pedidosDePermissaoAdmin(db: AppData): PedidoPermissao[] {
  return pedidosAprovacao(db).flatMap((pedido) => {
    if (pedido.kind !== 'permissao') return []
    const group = db.groups.find((item) => item.id === pedido.targetId)
    const user = group ? requerente(db, group) : undefined
    if (!group || !user) return []
    return [
      {
        pedido,
        user,
        tipo: user.role === 'estudante' ? 'Organizador' : 'Organizador (docente)',
        ambito: group.name,
        submittedAt: pedido.submittedAt,
      },
    ]
  })
}

export function pesquisarPedidosPermissao(items: PedidoPermissao[], query: string): PedidoPermissao[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return items
  return items.filter((item) => {
    const haystack = normalizeText([item.user.name, item.user.email, item.tipo, item.ambito].join(' '))
    return terms.every((term) => haystack.includes(term))
  })
}

export function dataDoPedido(item: PedidoPermissao, reference = new Date()): string {
  if (!item.submittedAt) return '—'
  const startOfToday = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate()).getTime()
  const days = Math.ceil((startOfToday - toTime(item.submittedAt)) / 86400000)
  if (days < 7) return formatRelative(item.submittedAt, reference)
  if (days < 14) return 'há 1 semana'
  if (days < 31) return `há ${Math.floor(days / 7)} semanas`
  return formatDate(item.submittedAt)
}

export function pedidosPermissaoCsv(items: PedidoPermissao[]): string {
  const header = ['Nome', 'Email', 'Pedido', 'Âmbito', 'Data']
  const rows = items.map((item) =>
    [item.user.name, item.user.email, item.tipo, item.ambito, item.submittedAt ?? ''].map(csvCell).join(';'),
  )
  return `﻿${[header.join(';'), ...rows].join('\n')}\n`
}
