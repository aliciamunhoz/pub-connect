import type { AppData, Group, User } from '../types'
import { GROUP_TYPE_LABELS, iniciaisDoGrupo, validarGrupo } from './formularioGrupo'
import type { GrupoForm } from './formularioGrupo'
import { loadDb, saveDb } from './store'
import { now, pushNotification, requireRole, uniqueId } from './utils'

const ACCESS_LABELS = {
  livre: 'Acesso livre para estudantes UPB',
  pedido: 'Adesão sujeita a aprovação',
} as const

export function isOwnGroup(user: User, group: Group): boolean {
  if (user.role === 'admin') return true
  return group.managerId === user.id || group.requestedBy === user.id
}

export function rascunhoGrupoDe(db: AppData, user: User, groupId: string): Group | null {
  const group = db.groups.find((item) => item.id === groupId)
  return group && group.status === 'rascunho' && isOwnGroup(user, group) ? group : null
}

function camposDoGrupo(db: AppData, form: GrupoForm) {
  const name = form.name.trim()
  const type = form.type || 'grupo-estudo'
  const access = form.requiresApproval ? 'pedido' : 'livre'
  const location = db.locations.find((item) => item.id === form.locationId)
  const hasMeeting = form.frequency !== '' && form.weekday !== '' && !!form.time

  return {
    name,
    initials: iniciaisDoGrupo(name),
    type,
    typeLabel: GROUP_TYPE_LABELS[type],
    description: form.description.trim(),
    tags: form.tags,
    topic: form.topic.trim() || undefined,
    course: form.course || undefined,
    year: form.year ? Number(form.year) : undefined,
    meeting:
      hasMeeting && form.frequency
        ? {
            frequency: form.frequency,
            weekday: Number(form.weekday),
            time: form.time,
            locationId: location?.id ?? null,
            location: location?.name ?? '',
            online: form.online,
            onlineUrl: form.online ? form.onlineUrl.trim() : undefined,
          }
        : undefined,
    memberLimit: form.memberLimit.trim() ? Number(form.memberLimit) : null,
    visibility: form.visibility,
    invitedIds: form.invitedIds,
    access,
    accessLabel: ACCESS_LABELS[access],
  } satisfies Partial<Group>
}

function validar(db: AppData, form: GrupoForm, rascunho: boolean, ignoreId?: string) {
  const errors = validarGrupo(db, form, ignoreId)
  const relevant = rascunho ? [errors.name].filter((message) => message && !message.includes('pelo menos')) : Object.values(errors)
  const first = relevant.find(Boolean)
  if (first) throw new Error(first.replace(/^Erro: /, ''))
}

function avisarSubmissao(db: AppData, user: User, group: Group) {
  if (group.status !== 'pendente') return
  const link = { type: 'group' as const, id: group.id }
  for (const admin of db.users.filter((item) => item.role === 'admin')) {
    pushNotification(db, admin.id, `Novo grupo para aprovação: "${group.name}"`, 'aprovacoes', 'Aprovações', link)
  }
  pushNotification(db, user.id, `Grupo "${group.name}" em revisão pela administração`, 'aprovacoes', 'Aprovações', link)
}

export async function criarGrupo(userId: string, form: GrupoForm, rascunho = false): Promise<Group> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  validar(db, form, rascunho)
  const fields = camposDoGrupo(db, form)

  const group: Group = {
    ...fields,
    id: uniqueId(fields.name, db.groups),
    membersCount: 0,
    managerId: user.id,
    memberIds: [],
    joinRequests: [],
    sessions: [],
    eventIds: [],
    status: rascunho ? 'rascunho' : 'pendente',
    requestedBy: user.id,
    submittedAt: rascunho ? undefined : now(),
  }

  db.groups.push(group)
  avisarSubmissao(db, user, group)
  saveDb(db)
  return group
}

export async function atualizarRascunhoGrupo(
  userId: string,
  groupId: string,
  form: GrupoForm,
  rascunho = false,
): Promise<Group> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const group = rascunhoGrupoDe(db, user, groupId)
  if (!group) throw new Error('Este rascunho já não existe ou não te pertence.')
  validar(db, form, rascunho, group.id)

  Object.assign(group, camposDoGrupo(db, form))
  group.status = rascunho ? 'rascunho' : 'pendente'
  if (!rascunho) group.submittedAt = now()

  avisarSubmissao(db, user, group)
  saveDb(db)
  return group
}
