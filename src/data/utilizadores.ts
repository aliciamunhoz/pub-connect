import type { AppData, Role, User } from '../types'
import { ROLE_LABELS, USER_STATUS } from '../components/ui/status'
import { normalizeText } from './agenda'
import { loadDb, saveDb } from './store'
import { registarHistorico } from './formularioUtilizador'
import { requireRole } from './utils'

export type FiltroPerfil = 'todos' | Role

export const FILTROS_PERFIL: { value: FiltroPerfil; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'estudante', label: 'Estudantes' },
  { value: 'organizador', label: 'Organizadores' },
  { value: 'admin', label: 'Administradores' },
]

export const POR_PAGINA = 7

export function isFiltroPerfil(value: string | null): value is FiltroPerfil {
  return FILTROS_PERFIL.some((item) => item.value === value)
}

export function papelDe(user: User): string {
  if (user.role === 'estudante' && user.international) return 'Estudante internacional'
  return ROLE_LABELS[user.role]
}

export function cursoOuServico(user: User): string {
  if (user.role !== 'estudante') return user.entity
  return `${user.course.replace(/^Engenharia\b/, 'Eng.')} · ${user.year}.º ano`
}

export function pedidosDePermissao(db: AppData): User[] {
  return db.users.filter((user) => user.status === 'pedido-pendente')
}

export function contarPerfis(users: User[]): Record<FiltroPerfil, number> {
  const counts: Record<FiltroPerfil, number> = { todos: users.length, estudante: 0, organizador: 0, admin: 0 }
  for (const user of users) counts[user.role] += 1
  return counts
}

export function filtrarUtilizadores(users: User[], perfil: FiltroPerfil, query: string): User[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return users
    .filter((user) => {
      if (perfil !== 'todos' && user.role !== perfil) return false
      if (terms.length === 0) return true
      const haystack = normalizeText([user.name, user.email, papelDe(user), cursoOuServico(user)].join(' '))
      return terms.every((term) => haystack.includes(term))
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
}

export type Pagina<T> = { items: T[]; page: number; pages: number; from: number; to: number; total: number }

export function paginar<T>(items: T[], page: number, size = POR_PAGINA): Pagina<T> {
  const pages = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(Math.max(1, page), pages)
  const start = (current - 1) * size
  const slice = items.slice(start, start + size)
  return {
    items: slice,
    page: current,
    pages,
    from: slice.length === 0 ? 0 : start + 1,
    to: start + slice.length,
    total: items.length,
  }
}

export function paginasVisiveis(page: number, pages: number): (number | 'gap')[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, index) => index + 1)
  const wanted = new Set([1, pages, page - 1, page, page + 1])
  if (page <= 3) [2, 3].forEach((item) => wanted.add(item))
  if (page >= pages - 2) [pages - 2, pages - 1].forEach((item) => wanted.add(item))
  const sorted = [...wanted].filter((item) => item >= 1 && item <= pages).sort((a, b) => a - b)
  const result: (number | 'gap')[] = []
  sorted.forEach((item, index) => {
    if (index > 0 && item - sorted[index - 1] > 1) result.push('gap')
    result.push(item)
  })
  return result
}

export function csvCell(value: string) {
  return /[;"\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function utilizadoresCsv(users: User[]): string {
  const header = ['Nome', 'Email', 'Papel', 'Curso / Serviço', 'Estado']
  const rows = users.map((user) =>
    [user.name, user.email, papelDe(user), cursoOuServico(user), USER_STATUS[user.status].label].map(csvCell).join(';'),
  )
  return `﻿${[header.join(';'), ...rows].join('\n')}\n`
}

export async function alterarEstadoConta(adminId: string, userId: string, ativo: boolean): Promise<User> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  if (adminId === userId) throw new Error('Não podes desativar a tua própria conta.')
  const user = db.users.find((item) => item.id === userId)
  if (!user) throw new Error('Utilizador não encontrado.')
  if (ativo && user.status !== 'inativo') throw new Error('Esta conta não está desativada.')
  if (!ativo && user.status === 'inativo') throw new Error('Esta conta já está desativada.')
  user.status = ativo ? 'ativo' : 'inativo'
  registarHistorico(user, ativo ? 'Conta reativada' : 'Conta desativada', admin.name)
  saveDb(db)
  return user
}
