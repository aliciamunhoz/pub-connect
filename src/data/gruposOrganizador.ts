import type { AppData, Group, User } from '../types'
import { GROUP_TYPE_LABELS, iniciaisDoGrupo, validarGrupo } from './formularioGrupo'
import type { GrupoForm } from './formularioGrupo'
import { loadDb, saveDb } from './store'
import { now, pushNotification, requireRole, uniqueId } from './utils'
import { t } from '../i18n/translate'

/** Rótulo do tipo de acesso. */
const ACCESS_LABELS = {
  livre: 'Acesso livre para estudantes UPB',
  pedido: 'Adesão sujeita a aprovação',
} as const

/** O administrador gere todos; o organizador só os que gere ou pediu. */
export function isOwnGroup(user: User, group: Group): boolean {
  if (user.role === 'admin') return true
  // Quem pediu a criação também gere o grupo enquanto não houver responsável.
  return group.managerId === user.id || group.requestedBy === user.id
}

/** Rascunho de grupo do utilizador, se existir. */
export function rascunhoGrupoDe(db: AppData, user: User, groupId: string): Group | null {
  const group = db.groups.find((item) => item.id === groupId)
  return group && group.status === 'rascunho' && isOwnGroup(user, group) ? group : null
}

/** Converte o formulário nos campos do grupo. */
function camposDoGrupo(db: AppData, form: GrupoForm) {
  const name = form.name.trim()
  // Rascunhos podem não ter tipo; usa grupo de estudo por defeito.
  const type = form.type || 'grupo-estudo'
  const access = form.requiresApproval ? 'pedido' : 'livre'
  const location = db.locations.find((item) => item.id === form.locationId)
  // Só guarda o encontro regular quando frequência, dia e hora estão preenchidos.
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

/** Lança o primeiro erro relevante; num rascunho só o nome é obrigatório. */
function validar(db: AppData, form: GrupoForm, rascunho: boolean, ignoreId?: string) {
  const errors = validarGrupo(db, form, ignoreId)
  // Num rascunho só conta o erro de nome em falta ou repetido; o comprimento mínimo fica para a submissão.
  // Compara com a mensagem traduzida, para funcionar em qualquer idioma.
  const relevant = rascunho
    ? [errors.name].filter((message) => message && message !== t('formGrupo.erroNomeCurto'))
    : Object.values(errors)
  const first = relevant.find(Boolean)
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))
}

/** Quando o grupo fica pendente, avisa os administradores para o aprovarem. */
function avisarSubmissao(db: AppData, user: User, group: Group) {
  if (group.status !== 'pendente') return
  const link = { type: 'group' as const, id: group.id }
  // Avisa todos os administradores e confirma ao organizador que o grupo está em revisão.
  for (const admin of db.users.filter((item) => item.role === 'admin')) {
    pushNotification(db, admin.id, `Novo grupo para aprovação: "${group.name}"`, 'aprovacoes', 'Aprovações', link)
  }
  pushNotification(db, user.id, `Grupo "${group.name}" em revisão pela administração`, 'aprovacoes', 'Aprovações', link)
}

/** Cria um grupo em rascunho ou submete-o à aprovação. */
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

/** Atualiza um rascunho de grupo e, se `rascunho` for falso, submete-o à aprovação. */
export async function atualizarRascunhoGrupo(
  userId: string,
  groupId: string,
  form: GrupoForm,
  rascunho = false,
): Promise<Group> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['organizador', 'admin'])
  const group = rascunhoGrupoDe(db, user, groupId)
  if (!group) throw new Error(t('erro.rascunhoGrupo'))
  validar(db, form, rascunho, group.id)

  Object.assign(group, camposDoGrupo(db, form))
  // Submeter passa o grupo a pendente e regista a data da submissão.
  group.status = rascunho ? 'rascunho' : 'pendente'
  if (!rascunho) group.submittedAt = now()

  avisarSubmissao(db, user, group)
  saveDb(db)
  return group
}
