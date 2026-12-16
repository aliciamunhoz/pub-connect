import type { AppData, Group, GroupSession, GroupType, User } from '../types'
import { toTime } from '../utils/format'
import { normalizeText } from './agenda'
import { option, tc } from '../i18n/translate'

/** Filtro por tipo de grupo; `todos` mostra tudo. */
export type GroupFilter = GroupType | 'todos'

/** Relação do estudante com um grupo. */
export type GroupMembership = 'membro' | 'pedido' | 'nenhum'

/** Chips de filtro da lista de grupos. */
export const GROUP_FILTERS: { value: GroupFilter; label: string }[] = [
  option('todos', 'grupos.filtroTodos'),
  option('grupo-estudo', 'grupos.filtroEstudo'),
  option('nucleo', 'grupos.filtroNucleo'),
  option('associacao', 'grupos.filtroAssociacao'),
  option('clube', 'grupos.filtroClube'),
]

/** Valida o filtro lido do URL. */
export function isGroupFilter(value: string | null): value is GroupFilter {
  return GROUP_FILTERS.some((item) => item.value === value)
}

/** Grupos que o estudante pode ver (só os ativos). */
export function gruposVisiveis(db: AppData): Group[] {
  return db.groups.filter((group) => group.status === 'ativo')
}

/** Filtra por tipo e pesquisa nos dados do grupo. Todas as palavras têm de aparecer. */
export function filtrarGrupos(groups: Group[], type: GroupFilter, query: string): Group[] {
  // Cada palavra da pesquisa tem de aparecer no nome, tipo, descrição, etiquetas ou interesses.
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return groups.filter((group) => {
    if (type !== 'todos' && group.type !== type) return false
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [group.name, group.typeLabel, group.description, group.about, ...(group.tags ?? []), ...(group.interests ?? [])]
        .filter(Boolean)
        .join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}

/** Se o estudante é membro, tem um pedido pendente ou não tem relação com o grupo. */
export function estadoNoGrupo(group: Group, userId: string): GroupMembership {
  if (group.memberIds.includes(userId)) return 'membro'
  // Só um pedido ainda pendente conta; pedidos recusados permitem pedir de novo.
  if (group.joinRequests.some((item) => item.userId === userId && item.status === 'pendente')) return 'pedido'
  return 'nenhum'
}

/** Texto do número de membros (singular/plural), no idioma atual. */
export function membersLabel(count: number): string {
  return tc(count, 'comum.membros.um', 'comum.membros.varios')
}

/** Devolve o grupo só se o estudante o puder ver. */
export function grupoParaEstudante(db: AppData, groupId: string): Group | null {
  return gruposVisiveis(db).find((group) => group.id === groupId) ?? null
}

/** Sessões futuras do grupo, da mais próxima para a mais distante. */
export function proximasSessoes(group: Group, reference = Date.now()): GroupSession[] {
  // Ignora sessões passadas e ordena da mais próxima para a mais distante.
  return group.sessions
    .filter((session) => toTime(session.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
}

/** Utilizadores membros do grupo. */
export function membrosDoGrupo(db: AppData, group: Group): User[] {
  // Ignora ids de utilizadores que já não existem.
  return group.memberIds
    .map((id) => db.users.find((user) => user.id === id))
    .filter((user): user is User => !!user)
}
