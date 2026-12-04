import type { AppData, Permission, Role, StaffUser, StudentUser, User, UserHistoryEntry } from '../types'
import { ROLE_LABELS } from '../components/ui/status'
import { toTime } from '../utils/format'
import { loadDb, saveDb } from './store'
import { now, pushNotification, requireRole, uniqueId } from './utils'

export const PERMISSION_GROUPS: { title: string; items: { value: Permission; label: string }[] }[] = [
  {
    title: 'Eventos',
    items: [
      { value: 'criar-eventos', label: 'Criar e editar eventos' },
      { value: 'validar-inscricoes', label: 'Validar inscrições e gerir lista de espera' },
      { value: 'cancelar-eventos', label: 'Cancelar eventos' },
    ],
  },
  {
    title: 'Grupos e comunidades',
    items: [
      { value: 'criar-grupos', label: 'Criar grupos e comunidades' },
      { value: 'moderar-grupos', label: 'Moderar publicações e membros' },
    ],
  },
  {
    title: 'Comunicação',
    items: [
      { value: 'notificar-membros', label: 'Enviar notificações aos membros dos seus grupos' },
      { value: 'publicar-oportunidades', label: 'Publicar oportunidades' },
    ],
  },
]

const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((group) => group.items.map((item) => item.value))

export const DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  estudante: [],
  organizador: ['criar-eventos', 'validar-inscricoes', 'criar-grupos', 'moderar-grupos', 'notificar-membros'],
  admin: ALL_PERMISSIONS,
}

export const ROLE_SUMMARY: Record<Role, string> = {
  estudante:
    'Estudante: inscreve-se em eventos, adere a grupos, guarda oportunidades e recebe notificações. Não tem permissões de gestão.',
  organizador:
    'Organizador: cria e gere eventos, valida inscrições e consulta participantes. Não pode gerir utilizadores nem publicar oportunidades.',
  admin:
    'Administrador: gere utilizadores, aprova eventos e grupos, publica oportunidades e envia notificações para toda a plataforma.',
}

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'estudante', label: 'Estudante' },
  { value: 'organizador', label: 'Organizador' },
  { value: 'admin', label: 'Administrador' },
]

export const COURSE_OPTIONS = ['Engenharia Informática', 'Engenharia Civil', 'Design', 'Gestão'].map((value) => ({
  value,
  label: value,
}))

export const YEAR_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: `${value}.º ano` }))

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@upb\.pt$/i

export type UtilizadorForm = {
  name: string
  email: string
  role: Role
  course: string
  year: string
  international: boolean
  entity: string
  interests: string[]
  permissions: Permission[]
  scopeGroupId: string
  validUntil: string
  active: boolean
  welcome: boolean
}

export type CampoUtilizador = 'name' | 'email' | 'course' | 'year' | 'entity' | 'validUntil'

export type ErrosUtilizador = Partial<Record<CampoUtilizador, string>>

export const CAMPOS_UTILIZADOR: CampoUtilizador[] = ['name', 'email', 'course', 'year', 'entity', 'validUntil']

export function formularioUtilizadorVazio(): UtilizadorForm {
  return {
    name: '',
    email: '',
    role: 'estudante',
    course: '',
    year: '1',
    international: false,
    entity: '',
    interests: [],
    permissions: [],
    scopeGroupId: '',
    validUntil: '',
    active: true,
    welcome: true,
  }
}

export function formularioDoUtilizador(user: User): UtilizadorForm {
  return {
    name: user.name,
    email: user.email,
    role: user.role,
    course: user.role === 'estudante' ? user.course : '',
    year: user.role === 'estudante' ? String(user.year) : '1',
    international: user.role === 'estudante' ? user.international : false,
    entity: user.role === 'estudante' ? '' : user.entity,
    interests: [...(user.interests ?? [])],
    permissions: [...(user.permissions ?? DEFAULT_PERMISSIONS[user.role])],
    scopeGroupId: user.scopeGroupId ?? '',
    validUntil: user.validUntil ?? '',
    active: user.status !== 'inativo',
    welcome: false,
  }
}

export function comPapel(form: UtilizadorForm, role: Role): UtilizadorForm {
  return { ...form, role, permissions: [...DEFAULT_PERMISSIONS[role]] }
}

export function interessesDisponiveis(db: AppData, selected: string[] = []): string[] {
  const all = new Set<string>()
  for (const user of db.users) for (const interest of user.interests ?? []) all.add(interest)
  for (const event of db.events) for (const interest of event.interests ?? []) all.add(interest)
  for (const interest of selected) all.add(interest)
  return [...all].sort((a, b) => a.localeCompare(b, 'pt'))
}

export function validarUtilizador(db: AppData, form: UtilizadorForm, ignoreId?: string): ErrosUtilizador {
  const errors: ErrosUtilizador = {}
  const name = form.name.trim()
  const email = form.email.trim().toLowerCase()

  if (!name) errors.name = 'Erro: indica o nome completo'
  else if (name.split(/\s+/).length < 2) errors.name = 'Erro: indica o nome e o apelido'

  if (!email) errors.email = 'Erro: indica o email institucional'
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Erro: use um email @upb.pt'
  else if (db.users.some((user) => user.id !== ignoreId && user.email.toLowerCase() === email)) {
    errors.email = 'Erro: já existe uma conta com este email'
  }

  if (form.role === 'estudante') {
    if (!form.course) errors.course = 'Erro: escolhe o curso'
    if (!form.year) errors.year = 'Erro: escolhe o ano'
  } else if (!form.entity.trim()) {
    errors.entity = 'Erro: indica o serviço ou entidade'
  }

  if (form.validUntil && form.validUntil < now().slice(0, 10)) errors.validUntil = 'Erro: a data tem de ser futura'
  return errors
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return `${first}${last}`.toUpperCase()
}

function roleLabelFor(previous: User | null, role: Role) {
  return previous && previous.role === role ? previous.roleLabel : ROLE_LABELS[role]
}

function construir(previous: User | null, id: string, form: UtilizadorForm): User {
  const name = form.name.trim()
  const base = {
    id,
    roleLabel: roleLabelFor(previous, form.role),
    name,
    initials: previous && previous.name === name ? previous.initials : initialsOf(name),
    email: form.email.trim().toLowerCase(),
    status: previous?.status ?? (form.active ? 'ativo' : 'inativo'),
    language: previous?.language,
    interests: [...form.interests],
    notificationPrefs: previous?.notificationPrefs,
    permissions: form.role === 'admin' ? [...ALL_PERMISSIONS] : [...form.permissions],
    scopeGroupId: form.role === 'estudante' ? null : form.scopeGroupId || null,
    validUntil: form.role === 'estudante' ? null : form.validUntil || null,
    createdAt: previous?.createdAt,
    history: [...(previous?.history ?? [])],
  }

  if (form.role === 'estudante') {
    const student: StudentUser = {
      ...base,
      role: 'estudante',
      course: form.course,
      year: Number(form.year),
      international: form.international,
    }
    return student
  }

  const staff: StaffUser = {
    ...base,
    role: form.role,
    entity: form.entity.trim(),
    position: previous && previous.role !== 'estudante' ? previous.position : ROLE_LABELS[form.role],
    bio: previous && previous.role !== 'estudante' ? previous.bio : '',
    contact: previous && previous.role !== 'estudante' ? previous.contact : '',
    linkedin: previous && previous.role !== 'estudante' ? previous.linkedin : '',
  }
  return staff
}

export function registarHistorico(user: User, title: string, by: string) {
  const entry: UserHistoryEntry = {
    id: `h-${Date.now().toString(36)}-${(user.history?.length ?? 0) + 1}`,
    title,
    by,
    at: now(),
  }
  user.history = [...(user.history ?? []), entry]
}

export async function criarUtilizador(adminId: string, form: UtilizadorForm): Promise<User> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const errors = validarUtilizador(db, form)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first.replace(/^Erro: /, ''))

  const user = construir(null, uniqueId(`u ${form.name}`, db.users), form)
  user.createdAt = now()
  registarHistorico(user, `Conta criada como ${ROLE_LABELS[form.role]}`, admin.name)
  db.users.push(user)

  if (form.welcome && user.status === 'ativo') {
    pushNotification(db, user.id, `Boas-vindas à UPB Connect, ${user.name.split(' ')[0]}!`, 'aviso', 'Conta', null)
  }

  saveDb(db)
  return user
}

const sameList = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

export function alteracoes(user: User, form: UtilizadorForm): string[] {
  const current = formularioDoUtilizador(user)
  const changes: string[] = []
  if (current.role !== form.role) changes.push(`Papel alterado para ${ROLE_LABELS[form.role]}`)
  else if (form.role !== 'admin' && !sameList(current.permissions, form.permissions)) changes.push('Permissões atualizadas')
  if (form.role !== 'estudante' && (current.scopeGroupId !== form.scopeGroupId || current.validUntil !== form.validUntil)) {
    changes.push('Âmbito e validade atualizados')
  }
  if (!sameList(current.interests, form.interests)) changes.push('Interesses atualizados')
  const data = form.role === 'estudante'
    ? [current.course !== form.course, current.year !== form.year, current.international !== form.international]
    : [current.entity !== form.entity.trim()]
  if (
    current.name !== form.name.trim() ||
    current.email !== form.email.trim().toLowerCase() ||
    (current.role === form.role && data.some(Boolean))
  ) {
    changes.push('Dados da conta atualizados')
  }
  return changes
}

export async function editarUtilizador(
  adminId: string,
  userId: string,
  form: UtilizadorForm,
  avisar: boolean,
): Promise<{ user: User; changes: string[] }> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const index = db.users.findIndex((item) => item.id === userId)
  if (index === -1) throw new Error('Utilizador não encontrado.')
  const previous = db.users[index]
  if (previous.id === admin.id && form.role !== 'admin') throw new Error('Não podes alterar o teu próprio papel.')

  const errors = validarUtilizador(db, form, userId)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first.replace(/^Erro: /, ''))

  const changes = alteracoes(previous, form)
  if (changes.length === 0) return { user: previous, changes }

  const user = construir(previous, previous.id, form)
  for (const change of changes) registarHistorico(user, change, admin.name)
  db.users[index] = user

  if (avisar && user.id !== admin.id) {
    pushNotification(db, user.id, `A administração atualizou a tua conta: ${changes.join(' · ')}`, 'aviso', 'Conta', null)
  }

  saveDb(db)
  return { user, changes }
}

export function historicoDoUtilizador(db: AppData, user: User): UserHistoryEntry[] {
  const entries: UserHistoryEntry[] = [...(user.history ?? [])]
  for (const group of db.groups) {
    if (group.status === 'pendente' && group.requestedBy === user.id && user.status === 'pedido-pendente' && group.submittedAt) {
      entries.push({ id: `pedido-${group.id}`, title: 'Pedido de permissão de organizador', by: user.name, at: group.submittedAt })
    }
  }
  return entries.reverse().sort((a, b) => toTime(b.at) - toTime(a.at))
}
