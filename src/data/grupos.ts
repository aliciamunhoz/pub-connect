import type { AppData, Group, GroupSession, GroupType, User } from '../types'
import { toTime } from '../utils/format'
import { normalizeText } from './agenda'

export type GroupFilter = GroupType | 'todos'

export type GroupMembership = 'membro' | 'pedido' | 'nenhum'

export const GROUP_FILTERS: { value: GroupFilter; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'grupo-estudo', label: 'Grupos de estudo' },
  { value: 'nucleo', label: 'Núcleos de estudantes' },
  { value: 'associacao', label: 'Associações académicas' },
  { value: 'clube', label: 'Clubes temáticos' },
]

export function isGroupFilter(value: string | null): value is GroupFilter {
  return GROUP_FILTERS.some((item) => item.value === value)
}

export function gruposVisiveis(db: AppData): Group[] {
  return db.groups.filter((group) => group.status === 'ativo')
}

export function filtrarGrupos(groups: Group[], type: GroupFilter, query: string): Group[] {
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

export function estadoNoGrupo(group: Group, userId: string): GroupMembership {
  if (group.memberIds.includes(userId)) return 'membro'
  if (group.joinRequests.some((item) => item.userId === userId && item.status === 'pendente')) return 'pedido'
  return 'nenhum'
}

export function membersLabel(count: number): string {
  return count === 1 ? '1 membro' : `${count} membros`
}

export function grupoParaEstudante(db: AppData, groupId: string): Group | null {
  return gruposVisiveis(db).find((group) => group.id === groupId) ?? null
}

export function proximasSessoes(group: Group, reference = Date.now()): GroupSession[] {
  return group.sessions
    .filter((session) => toTime(session.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
}

export function membrosDoGrupo(db: AppData, group: Group): User[] {
  return group.memberIds
    .map((id) => db.users.find((user) => user.id === id))
    .filter((user): user is User => !!user)
}
