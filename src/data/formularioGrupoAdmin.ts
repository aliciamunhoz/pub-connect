import type { AppData, Group, GroupType, GroupVisibility, User } from '../types'
import { normalizeText } from './agenda'
import { GROUP_TYPE_LABELS, NAME_MAX, iniciaisDoGrupo } from './formularioGrupo'
import { interessadosEm } from './formularioOportunidade'
import { loadDb, saveDb } from './store'
import { now, pushNotification, requireRole, uniqueId } from './utils'

export type GrupoAdminForm = {
  type: GroupType | ''
  managerId: string
  name: string
  description: string
  course: string
  visibility: GroupVisibility
  memberLimit: string
  contact: string
  logo: string
  interests: string[]
  requiresApproval: boolean
  notify: boolean
}

export type CampoGrupoAdmin = 'type' | 'managerId' | 'name' | 'description' | 'memberLimit' | 'contact'

export type ErrosGrupoAdmin = Partial<Record<CampoGrupoAdmin, string>>

export const CAMPOS_GRUPO_ADMIN: CampoGrupoAdmin[] = ['type', 'managerId', 'name', 'description', 'memberLimit', 'contact']

export const CAMPOS_RASCUNHO_GRUPO_ADMIN: CampoGrupoAdmin[] = ['type', 'managerId', 'name', 'memberLimit', 'contact']

export const PRIVACIDADE_OPTIONS: { value: GroupVisibility; label: string; short: string }[] = [
  { value: 'publico', label: 'Aberto — qualquer pessoa pode entrar', short: 'Aberto' },
  { value: 'convite', label: 'Privado — só por convite', short: 'Privado' },
]

const ACCESS_LABELS = {
  livre: 'Acesso livre para estudantes UPB',
  pedido: 'Adesão sujeita a aprovação',
} as const

export function formularioGrupoAdminVazio(): GrupoAdminForm {
  return {
    type: '',
    managerId: '',
    name: '',
    description: '',
    course: '',
    visibility: 'publico',
    memberLimit: '',
    contact: '',
    logo: '',
    interests: [],
    requiresApproval: true,
    notify: true,
  }
}

export function formularioDoGrupoAdmin(group: Group): GrupoAdminForm {
  return {
    type: group.type,
    managerId: group.managerId ?? '',
    name: group.name,
    description: group.description,
    course: group.course ?? '',
    visibility: group.visibility ?? 'publico',
    memberLimit: group.memberLimit ? String(group.memberLimit) : '',
    contact: group.contactEmail ?? '',
    logo: group.logo ?? '',
    interests: group.interests ?? [],
    requiresApproval: group.access === 'pedido',
    notify: true,
  }
}

export function responsaveisDisponiveis(db: AppData): { value: string; label: string }[] {
  return db.users
    .filter((user) => user.status === 'ativo')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
    .map((user) => ({ value: user.id, label: user.name }))
}

export function cursosDosGrupos(db: AppData): { value: string; label: string }[] {
  const courses = new Set<string>()
  for (const user of db.users) if (user.role === 'estudante') courses.add(user.course)
  for (const group of db.groups) if (group.course) courses.add(group.course)
  return [
    { value: '', label: 'Todos os cursos' },
    ...[...courses]
      .sort((a, b) => a.localeCompare(b, 'pt'))
      .map((course) => ({ value: course, label: course.replace(/^Engenharia\b/, 'Eng.') })),
  ]
}

export function interessesDosGrupos(db: AppData): string[] {
  const all = new Set<string>()
  for (const group of db.groups) for (const interest of group.interests ?? []) all.add(interest)
  for (const user of db.users) for (const interest of user.interests ?? []) all.add(interest)
  return [...all].sort((a, b) => a.localeCompare(b, 'pt'))
}

export function interessadosNoGrupo(db: AppData, form: GrupoAdminForm): { interest: string; count: number } | null {
  const interest = form.interests[0]
  return interest ? { interest, count: interessadosEm(db, interest) } : null
}

export function validarGrupoAdmin(db: AppData, form: GrupoAdminForm, group?: Group): ErrosGrupoAdmin {
  const errors: ErrosGrupoAdmin = {}
  if (!form.type) errors.type = 'Erro: escolhe o tipo de grupo'
  if (!form.managerId) errors.managerId = 'Erro: escolhe o responsável'
  else if (!db.users.some((user) => user.id === form.managerId && user.status === 'ativo')) {
    errors.managerId = 'Erro: o responsável tem de ter uma conta ativa'
  }

  const name = form.name.trim()
  if (!name) errors.name = 'Erro: indica o nome do grupo'
  else if (name.length < 3) errors.name = 'Erro: o nome tem de ter pelo menos 3 caracteres'
  else if (name.length > NAME_MAX) errors.name = `Erro: o nome pode ter no máximo ${NAME_MAX} caracteres`
  else if (db.groups.some((item) => item.id !== group?.id && normalizeText(item.name) === normalizeText(name))) {
    errors.name = 'Erro: já existe um grupo com este nome'
  }

  if (!form.description.trim()) errors.description = 'Erro: descreve o grupo'

  const limit = form.memberLimit.trim()
  if (limit) {
    const value = Number(limit)
    if (!Number.isInteger(value) || value <= 0) errors.memberLimit = 'Erro: indica um número inteiro positivo ou deixa vazio'
    else if (group && value < group.membersCount) {
      errors.memberLimit = `Erro: o grupo já tem ${group.membersCount} membros; o máximo não pode ser menor`
    }
  }

  const contact = form.contact.trim()
  if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) errors.contact = 'Erro: indica um email válido'
  return errors
}

export function nomeDoResponsavel(db: AppData, managerId: string): string {
  return db.users.find((user) => user.id === managerId)?.name ?? ''
}

function camposDoGrupoAdmin(form: GrupoAdminForm) {
  if (!form.type) throw new Error('Escolhe o tipo de grupo.')
  const name = form.name.trim()
  const access = form.requiresApproval ? 'pedido' : 'livre'
  const limit = form.memberLimit.trim()
  return {
    name,
    initials: iniciaisDoGrupo(name),
    type: form.type,
    typeLabel: GROUP_TYPE_LABELS[form.type],
    description: form.description.trim(),
    course: form.course || undefined,
    visibility: form.visibility,
    memberLimit: limit ? Number(limit) : null,
    contactEmail: form.contact.trim() || undefined,
    logo: form.logo || undefined,
    interests: form.interests,
    access,
    accessLabel: ACCESS_LABELS[access],
    managerId: form.managerId,
  } satisfies Partial<Group>
}

function exigirValido(db: AppData, form: GrupoAdminForm, rascunho: boolean, group?: Group) {
  const errors = validarGrupoAdmin(db, form, group)
  const required = rascunho ? CAMPOS_RASCUNHO_GRUPO_ADMIN : CAMPOS_GRUPO_ADMIN
  const first = required.map((field) => errors[field]).find(Boolean)
  if (first) throw new Error(first.replace(/^Erro: /, ''))
}

function avisarResponsavel(db: AppData, admin: User, group: Group) {
  if (!group.managerId || group.managerId === admin.id) return
  pushNotification(db, group.managerId, `Passaste a ser responsável pelo grupo "${group.name}"`, 'aviso', 'Grupos', {
    type: 'group',
    id: group.id,
  })
}

export type ResultadoGrupoAdmin = { group: Group; notified: number }

export async function criarGrupoAdmin(adminId: string, form: GrupoAdminForm, rascunho: boolean): Promise<ResultadoGrupoAdmin> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  exigirValido(db, form, rascunho)
  const fields = camposDoGrupoAdmin(form)

  const group: Group = {
    ...fields,
    id: uniqueId(fields.name, db.groups),
    membersCount: 0,
    memberIds: [],
    joinRequests: [],
    sessions: [],
    eventIds: [],
    status: rascunho ? 'rascunho' : 'ativo',
    requestedBy: admin.id,
    submittedAt: now(),
  }
  if (!group.course) delete group.course
  if (!group.contactEmail) delete group.contactEmail
  if (!group.logo) delete group.logo

  db.groups.push(group)
  let notified = 0
  if (!rascunho) {
    avisarResponsavel(db, admin, group)
    const interest = form.interests[0]
    if (form.notify && interest) {
      for (const user of db.users) {
        if (user.role !== 'estudante' || user.status !== 'ativo' || user.id === group.managerId) continue
        if (!(user.interests ?? []).includes(interest)) continue
        pushNotification(db, user.id, `Novo grupo para ti: ${group.name}`, 'recomendacao', 'Recomendação', {
          type: 'group',
          id: group.id,
        })
        notified += 1
      }
    }
  }
  saveDb(db)
  return { group, notified }
}

export async function editarGrupoAdmin(adminId: string, groupId: string, form: GrupoAdminForm): Promise<ResultadoGrupoAdmin> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const group = db.groups.find((item) => item.id === groupId)
  if (!group) throw new Error('Grupo não encontrado.')
  if (group.status === 'arquivado') throw new Error('Este grupo está arquivado.')
  exigirValido(db, form, group.status === 'rascunho', group)

  const previousManager = group.managerId
  Object.assign(group, camposDoGrupoAdmin(form))
  if (!group.course) delete group.course
  if (!group.contactEmail) delete group.contactEmail
  if (!group.logo) delete group.logo
  if (group.managerId !== previousManager) avisarResponsavel(db, admin, group)

  let notified = 0
  if (form.notify && group.status === 'ativo') {
    for (const memberId of group.memberIds) {
      if (memberId === admin.id) continue
      pushNotification(db, memberId, `O grupo "${group.name}" foi atualizado`, 'aviso', 'Grupos', { type: 'group', id: group.id })
      notified += 1
    }
  }
  saveDb(db)
  return { group, notified }
}
