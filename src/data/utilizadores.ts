import type { AppData, Role, User } from '../types'
import { ROLE_LABELS, USER_STATUS } from '../components/ui/status'
import { option, t } from '../i18n/translate'
import { normalizeText } from './agenda'
import { loadDb, saveDb } from './store'
import { registarHistorico } from './formularioUtilizador'
import { requireRole } from './utils'

/** Filtro por perfil na lista de utilizadores. */
export type FiltroPerfil = 'todos' | Role

/** Rótulos dos filtros. */
export const FILTROS_PERFIL: { value: FiltroPerfil; label: string }[] = [
  option('todos', 'utilizadores.filtroTodos'),
  option('estudante', 'utilizadores.filtroEstudantes'),
  option('organizador', 'utilizadores.filtroOrganizadores'),
  option('admin', 'utilizadores.filtroAdmins'),
]

/** Utilizadores por página. */
export const POR_PAGINA = 7

/** Valida o filtro lido do URL. */
export function isFiltroPerfil(value: string | null): value is FiltroPerfil {
  return FILTROS_PERFIL.some((item) => item.value === value)
}

/** Nome do perfil mostrado na lista (distingue estudantes internacionais). */
export function papelDe(user: User): string {
  if (user.role === 'estudante' && user.international) return t('utilizadores.estudanteInternacional')
  return ROLE_LABELS[user.role]
}

/** Curso e ano do estudante, ou entidade do staff. */
export function cursoOuServico(user: User): string {
  if (user.role !== 'estudante') return user.entity
  return t('utilizadores.anoCurso', { course: user.course.replace(/^Engenharia\b/, 'Eng.'), year: user.year })
}

/** Contas à espera de aprovação. */
export function pedidosDePermissao(db: AppData): User[] {
  return db.users.filter((user) => user.status === 'pedido-pendente')
}

/** Número de utilizadores em cada filtro. */
export function contarPerfis(users: User[]): Record<FiltroPerfil, number> {
  const counts: Record<FiltroPerfil, number> = { todos: users.length, estudante: 0, organizador: 0, admin: 0 }
  for (const user of users) counts[user.role] += 1
  return counts
}

/** Filtra por perfil e pesquisa no nome, email, perfil e curso/entidade; ordena por nome. */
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

/** Uma página de resultados e os dados para a paginação ("1–7 de 30"). */
export type Pagina<T> = { items: T[]; page: number; pages: number; from: number; to: number; total: number }

/** Divide a lista em páginas, corrigindo uma página fora dos limites. */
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

/** Números de página a mostrar, com `gap` no lugar das reticências. */
export function paginasVisiveis(page: number, pages: number): (number | 'gap')[] {
  // Com poucas páginas mostra todas.
  if (pages <= 5) return Array.from({ length: pages }, (_, index) => index + 1)
  // Mostra sempre a primeira, a última, a atual e as vizinhas.
  const wanted = new Set([1, pages, page - 1, page, page + 1])
  if (page <= 3) [2, 3].forEach((item) => wanted.add(item))
  if (page >= pages - 2) [pages - 2, pages - 1].forEach((item) => wanted.add(item))
  const sorted = [...wanted].filter((item) => item >= 1 && item <= pages).sort((a, b) => a - b)
  const result: (number | 'gap')[] = []
  sorted.forEach((item, index) => {
    // Um salto entre números vira reticências.
    if (index > 0 && item - sorted[index - 1] > 1) result.push('gap')
    result.push(item)
  })
  return result
}

/** Escapa uma célula de CSV separado por `;`. */
export function csvCell(value: string) {
  return /[;"\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** CSV da lista de utilizadores. */
export function utilizadoresCsv(users: User[]): string {
  const header = [
    t('utilizadores.csvNome'),
    t('utilizadores.csvEmail'),
    t('utilizadores.csvPapel'),
    t('utilizadores.csvCurso'),
    t('utilizadores.csvEstado'),
  ]
  const rows = users.map((user) =>
    [user.name, user.email, papelDe(user), cursoOuServico(user), USER_STATUS[user.status].label].map(csvCell).join(';'),
  )
  return `﻿${[header.join(';'), ...rows].join('\n')}\n`
}

/** Ativa ou desativa uma conta. O administrador não pode desativar a própria. */
export async function alterarEstadoConta(adminId: string, userId: string, ativo: boolean): Promise<User> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  if (adminId === userId) throw new Error(t('erro.desativarPropria'))
  const user = db.users.find((item) => item.id === userId)
  if (!user) throw new Error(t('erro.utilizadorNaoEncontrado'))
  if (ativo && user.status !== 'inativo') throw new Error(t('erro.contaNaoDesativada'))
  if (!ativo && user.status === 'inativo') throw new Error(t('erro.contaJaDesativada'))
  user.status = ativo ? 'ativo' : 'inativo'
  registarHistorico(user, ativo ? 'Conta reativada' : 'Conta desativada', admin.name)
  saveDb(db)
  return user
}
