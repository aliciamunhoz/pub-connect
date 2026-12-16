import type { AppData, Group, GroupType, GroupVisibility, User } from '../types'
import { normalizeText } from './agenda'
import { GROUP_TYPE_LABELS, NAME_MAX, iniciaisDoGrupo } from './formularioGrupo'
import { interessadosEm } from './formularioOportunidade'
import { loadDb, saveDb } from './store'
import { now, pushNotification, requireRole, uniqueId } from './utils'
import { t } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'

/** Formulário de grupo do administrador, que escolhe também o responsável. */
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

/** Campos validados no formulário do administrador. */
export type CampoGrupoAdmin = 'type' | 'managerId' | 'name' | 'description' | 'memberLimit' | 'contact'

/** Mensagem de erro por campo. */
export type ErrosGrupoAdmin = Partial<Record<CampoGrupoAdmin, string>>

/** Campos obrigatórios para publicar. */
export const CAMPOS_GRUPO_ADMIN: CampoGrupoAdmin[] = ['type', 'managerId', 'name', 'description', 'memberLimit', 'contact']

/** Campos validados ao guardar um rascunho. */
export const CAMPOS_RASCUNHO_GRUPO_ADMIN: CampoGrupoAdmin[] = ['type', 'managerId', 'name', 'memberLimit', 'contact']

/** Opção de privacidade com os textos lidos na hora (getters), para acompanhar a mudança de idioma. */
function privacidade(value: GroupVisibility, labelKey: MessageKey, shortKey: MessageKey) {
  return {
    value,
    get label() {
      return t(labelKey)
    },
    get short() {
      return t(shortKey)
    },
  }
}

/** Opções de privacidade (público ou por convite). */
export const PRIVACIDADE_OPTIONS: { value: GroupVisibility; label: string; short: string }[] = [
  privacidade('publico', 'formGrupoAdmin.aberto', 'formGrupoAdmin.abertoCurto'),
  privacidade('convite', 'formGrupoAdmin.privado', 'formGrupoAdmin.privadoCurto'),
]

/** Rótulo do tipo de acesso. */
const ACCESS_LABELS = {
  livre: 'Acesso livre para estudantes UPB',
  pedido: 'Adesão sujeita a aprovação',
} as const

/** Formulário vazio para um novo grupo. */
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

/** Preenche o formulário a partir de um grupo existente. */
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

/** Utilizadores ativos que podem ser responsáveis, por ordem alfabética. */
export function responsaveisDisponiveis(db: AppData): { value: string; label: string }[] {
  // Qualquer conta ativa pode ser responsável por um grupo.
  return db.users
    .filter((user) => user.status === 'ativo')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
    .map((user) => ({ value: user.id, label: user.name }))
}

/** Cursos conhecidos (dos estudantes e dos grupos), para o select de curso. */
export function cursosDosGrupos(db: AppData): { value: string; label: string }[] {
  const courses = new Set<string>()
  for (const user of db.users) if (user.role === 'estudante') courses.add(user.course)
  for (const group of db.groups) if (group.course) courses.add(group.course)
  // A primeira opção (valor vazio) significa grupo aberto a todos os cursos.
  return [
    { value: '', label: t('formGrupoAdmin.todosCursos') },
    ...[...courses]
      .sort((a, b) => a.localeCompare(b, 'pt'))
      .map((course) => ({ value: course, label: course.replace(/^Engenharia\b/, 'Eng.') })),
  ]
}

/** Interesses conhecidos (dos grupos e dos utilizadores), para sugerir no formulário. */
export function interessesDosGrupos(db: AppData): string[] {
  const all = new Set<string>()
  for (const group of db.groups) for (const interest of group.interests ?? []) all.add(interest)
  for (const user of db.users) for (const interest of user.interests ?? []) all.add(interest)
  return [...all].sort((a, b) => a.localeCompare(b, 'pt'))
}

/** Primeiro interesse do grupo e quantos estudantes o têm. */
export function interessadosNoGrupo(db: AppData, form: GrupoAdminForm): { interest: string; count: number } | null {
  // O primeiro interesse é o tema principal, usado para avisar estudantes.
  const interest = form.interests[0]
  return interest ? { interest, count: interessadosEm(db, interest) } : null
}

/** Valida o formulário do administrador. */
export function validarGrupoAdmin(db: AppData, form: GrupoAdminForm, group?: Group): ErrosGrupoAdmin {
  const errors: ErrosGrupoAdmin = {}
  if (!form.type) errors.type = t('formGrupoAdmin.erroTipo')
  if (!form.managerId) errors.managerId = t('formGrupoAdmin.erroResponsavel')
  // O responsável pode ter sido desativado depois de escolhido.
  else if (!db.users.some((user) => user.id === form.managerId && user.status === 'ativo')) {
    errors.managerId = t('formGrupoAdmin.erroResponsavelInativo')
  }

  const name = form.name.trim()
  if (!name) errors.name = t('formGrupoAdmin.erroNome')
  else if (name.length < 3) errors.name = t('formGrupoAdmin.erroNomeCurto')
  else if (name.length > NAME_MAX) errors.name = t('formGrupoAdmin.erroNomeLongo', { max: NAME_MAX })
  // Nomes iguais ignorando maiúsculas e acentos contam como repetidos.
  else if (db.groups.some((item) => item.id !== group?.id && normalizeText(item.name) === normalizeText(name))) {
    errors.name = t('formGrupoAdmin.erroNomeRepetido')
  }

  if (!form.description.trim()) errors.description = t('formGrupoAdmin.erroDescricao')

  const limit = form.memberLimit.trim()
  // O limite de membros é opcional; vazio significa sem limite.
  if (limit) {
    const value = Number(limit)
    if (!Number.isInteger(value) || value <= 0) errors.memberLimit = t('formGrupoAdmin.erroLimite')
    // Ao editar, o limite não pode ficar abaixo dos membros atuais.
    else if (group && value < group.membersCount) {
      errors.memberLimit = t('formGrupoAdmin.erroLimiteMenor', { count: group.membersCount })
    }
  }

  const contact = form.contact.trim()
  if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) errors.contact = t('formGrupoAdmin.erroEmail')
  return errors
}

/** Nome do responsável a partir do id. */
export function nomeDoResponsavel(db: AppData, managerId: string): string {
  return db.users.find((user) => user.id === managerId)?.name ?? ''
}

/** Converte o formulário nos campos do grupo. */
function camposDoGrupoAdmin(form: GrupoAdminForm) {
  if (!form.type) throw new Error(t('erro.escolheTipoGrupo'))
  const name = form.name.trim()
  // "Requer aprovação" no formulário corresponde ao acesso por pedido.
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

/** Lança o primeiro erro dos campos obrigatórios (menos campos num rascunho). */
function exigirValido(db: AppData, form: GrupoAdminForm, rascunho: boolean, group?: Group) {
  const errors = validarGrupoAdmin(db, form, group)
  const required = rascunho ? CAMPOS_RASCUNHO_GRUPO_ADMIN : CAMPOS_GRUPO_ADMIN
  const first = required.map((field) => errors[field]).find(Boolean)
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))
}

/** Avisa o novo responsável, exceto se for o próprio administrador. */
function avisarResponsavel(db: AppData, admin: User, group: Group) {
  // Não faz sentido o administrador avisar-se a si próprio.
  if (!group.managerId || group.managerId === admin.id) return
  pushNotification(db, group.managerId, `Passaste a ser responsável pelo grupo "${group.name}"`, 'aviso', 'Grupos', {
    type: 'group',
    id: group.id,
  })
}

/** Resultado de criar ou editar: o grupo e quantos estudantes foram avisados. */
export type ResultadoGrupoAdmin = { group: Group; notified: number }

/** Cria um grupo (ativo ou rascunho), avisa o responsável e, se pedido, os estudantes interessados. */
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
  // Remove campos opcionais vazios, para não guardar `undefined` no JSON.
  if (!group.course) delete group.course
  if (!group.contactEmail) delete group.contactEmail
  if (!group.logo) delete group.logo

  db.groups.push(group)
  let notified = 0
  // Rascunhos não avisam ninguém; só um grupo publicado avisa o responsável e os interessados.
  if (!rascunho) {
    avisarResponsavel(db, admin, group)
    const interest = form.interests[0]
    if (form.notify && interest) {
      for (const user of db.users) {
        // O responsável já recebeu o seu próprio aviso.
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

/** Guarda a edição de um grupo pelo administrador e avisa o responsável se mudou e, se pedido, os membros. */
/**
 * Membros avisados quando o administrador grava alterações a um grupo: os membros com conta (`memberIds`),
 * sem o próprio administrador. É diferente de `membersCount`, o número de membros mostrado no grupo.
 */
export function membrosAvisaveis(group: Group, adminId: string): string[] {
  return group.memberIds.filter((memberId) => memberId !== adminId)
}

export async function editarGrupoAdmin(adminId: string, groupId: string, form: GrupoAdminForm): Promise<ResultadoGrupoAdmin> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const group = db.groups.find((item) => item.id === groupId)
  if (!group) throw new Error(t('erro.grupoNaoEncontrado'))
  if (group.status === 'arquivado') throw new Error(t('erro.grupoArquivado'))
  exigirValido(db, form, group.status === 'rascunho', group)

  // Guarda o responsável anterior para saber se mudou.
  const previousManager = group.managerId
  Object.assign(group, camposDoGrupoAdmin(form))
  if (!group.course) delete group.course
  if (!group.contactEmail) delete group.contactEmail
  if (!group.logo) delete group.logo
  if (group.managerId !== previousManager) avisarResponsavel(db, admin, group)

  let notified = 0
  // Avisa os membros só se pedido e se o grupo estiver ativo.
  if (form.notify && group.status === 'ativo') {
    for (const memberId of membrosAvisaveis(group, admin.id)) {
      pushNotification(db, memberId, `O grupo "${group.name}" foi atualizado`, 'aviso', 'Grupos', { type: 'group', id: group.id })
      notified += 1
    }
  }
  saveDb(db)
  return { group, notified }
}
