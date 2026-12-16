import type { AppData, User } from '../types'
import { formatDate, formatRelative, toTime } from '../utils/format'
import { t } from '../i18n/translate'
import { normalizeText } from './agenda'
import { pedidosAprovacao, requerente } from './painelAdmin'
import type { PedidoAprovacao } from './painelAdmin'
import { csvCell } from './utilizadores'

/** Pedido de permissão de organizador, com o utilizador e o âmbito pedido. */
export type PedidoPermissao = {
  pedido: PedidoAprovacao
  user: User
  tipo: string
  ambito: string
  submittedAt?: string
}

/** Pedidos de aprovação que são pedidos de permissão. */
export function pedidosDePermissaoAdmin(db: AppData): PedidoPermissao[] {
  return pedidosAprovacao(db).flatMap((pedido) => {
    // `flatMap` com `[]` permite filtrar e transformar ao mesmo tempo.
    if (pedido.kind !== 'permissao') return []
    const group = db.groups.find((item) => item.id === pedido.targetId)
    const user = group ? requerente(db, group) : undefined
    // Ignora pedidos cujo grupo ou requerente já não existe.
    if (!group || !user) return []
    return [
      {
        pedido,
        user,
        tipo: user.role === 'estudante' ? t('pedidosPermissao.tipoOrganizador') : t('pedidosPermissao.tipoDocente'),
        ambito: group.name,
        submittedAt: pedido.submittedAt,
      },
    ]
  })
}

/** Pesquisa pedidos por nome, email ou âmbito. */
export function pesquisarPedidosPermissao(items: PedidoPermissao[], query: string): PedidoPermissao[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return items
  return items.filter((item) => {
    const haystack = normalizeText([item.user.name, item.user.email, item.tipo, item.ambito].join(' '))
    return terms.every((term) => haystack.includes(term))
  })
}

/** Data do pedido: relativa até 1 mês ("há 2 semanas"), depois a data. */
export function dataDoPedido(item: PedidoPermissao, reference = new Date()): string {
  if (!item.submittedAt) return '—'
  const startOfToday = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate()).getTime()
  // Dias desde o pedido, contados a partir da meia-noite de hoje.
  const days = Math.ceil((startOfToday - toTime(item.submittedAt)) / 86400000)
  if (days < 7) return formatRelative(item.submittedAt, reference)
  if (days < 14) return t('pedidosPermissao.haSemana')
  if (days < 31) return t('pedidosPermissao.haSemanas', { count: Math.floor(days / 7) })
  return formatDate(item.submittedAt)
}

/** CSV dos pedidos de permissão. */
export function pedidosPermissaoCsv(items: PedidoPermissao[]): string {
  const header = [
    t('utilizadores.csvNome'),
    t('utilizadores.csvEmail'),
    t('pedidosPermissao.csvPedido'),
    t('pedidosPermissao.csvAmbito'),
    t('pedidosPermissao.csvData'),
  ]
  const rows = items.map((item) =>
    [item.user.name, item.user.email, item.tipo, item.ambito, item.submittedAt ?? ''].map(csvCell).join(';'),
  )
  // O BOM no início faz o Excel ler os acentos corretamente.
  return `﻿${[header.join(';'), ...rows].join('\n')}\n`
}
