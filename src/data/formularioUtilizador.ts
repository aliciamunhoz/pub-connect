import type { AppData, Language, Permission, Role, StaffUser, StudentUser, User, UserHistoryEntry } from '../types'
import { ROLE_LABEL_KEYS } from '../components/ui/status'
import { getCurrentLanguage, option, t, translate } from '../i18n/translate'
import type { MessageKey, MessageVars } from '../i18n/translate'
import { toTime } from '../utils/format'
import { loadDb, saveDb } from './store'
import { now, pushNotification, requireRole, uniqueId } from './utils'

/** Permissões agrupadas por área, como aparecem no formulário. */
export const PERMISSION_GROUPS: { title: string; items: { value: Permission; label: string }[] }[] = [
  permissionGroup('permissao.grupoEventos', [
    option('criar-eventos', 'permissao.criarEventos'),
    option('validar-inscricoes', 'permissao.validarInscricoes'),
    option('cancelar-eventos', 'permissao.cancelarEventos'),
  ]),
  permissionGroup('permissao.grupoGrupos', [
    option('criar-grupos', 'permissao.criarGrupos'),
    option('moderar-grupos', 'permissao.moderarGrupos'),
  ]),
  permissionGroup('permissao.grupoComunicacao', [
    option('notificar-membros', 'permissao.notificarMembros'),
    option('publicar-oportunidades', 'permissao.publicarOportunidades'),
  ]),
]

/** Grupo de permissões com o título traduzido no momento em que é lido (getter). */
function permissionGroup(titleKey: MessageKey, items: { value: Permission; label: string }[]) {
  return {
    get title() {
      return t(titleKey)
    },
    items,
  }
}

/** Nome do papel sempre em português, para o que fica gravado nos dados (rótulo, cargo, histórico). */
function papelGravado(role: Role): string {
  return translate('pt', ROLE_LABEL_KEYS[role])
}

/** Todas as permissões, usadas como predefinição do administrador. */
const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((group) => group.items.map((item) => item.value))

/** Permissões atribuídas por defeito a cada perfil. */
export const DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  estudante: [],
  organizador: ['criar-eventos', 'validar-inscricoes', 'criar-grupos', 'moderar-grupos', 'notificar-membros'],
  admin: ALL_PERMISSIONS,
}

/** Descrição curta de cada perfil, mostrada ao escolher o papel. */
export const ROLE_SUMMARY: Record<Role, string> = {
  get estudante() {
    return t('resumoPapel.estudante')
  },
  get organizador() {
    return t('resumoPapel.organizador')
  },
  get admin() {
    return t('resumoPapel.admin')
  },
}

/** Opções do seletor de papel. */
export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  option('estudante', ROLE_LABEL_KEYS.estudante),
  option('organizador', ROLE_LABEL_KEYS.organizador),
  option('admin', ROLE_LABEL_KEYS.admin),
]

/** Opções de curso para estudantes. */
export const COURSE_OPTIONS = ['Engenharia Informática', 'Engenharia Civil', 'Design', 'Gestão'].map((value) => ({
  value,
  label: value,
}))

/** Opções de ano curricular. */
export const YEAR_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({
  value: String(value),
  get label() {
    return t('utilizadores.ano', { year: value })
  },
}))

/** Só são aceites emails institucionais `@upb.pt`. */
const EMAIL_PATTERN = /^[a-z0-9._%+-]+@upb\.pt$/i

/** Formulário de criação/edição de utilizador pelo administrador. */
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

/** Campos validados no formulário. */
export type CampoUtilizador = 'name' | 'email' | 'course' | 'year' | 'entity' | 'validUntil'

/** Mensagem de erro por campo. */
export type ErrosUtilizador = Partial<Record<CampoUtilizador, string>>

/** Ordem dos campos, usada para mostrar o primeiro erro. */
export const CAMPOS_UTILIZADOR: CampoUtilizador[] = ['name', 'email', 'course', 'year', 'entity', 'validUntil']

/** Formulário vazio para um novo utilizador. */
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

/** Preenche o formulário a partir de um utilizador existente. */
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

/** Muda o papel e repõe as permissões por defeito desse papel. */
export function comPapel(form: UtilizadorForm, role: Role): UtilizadorForm {
  return { ...form, role, permissions: [...DEFAULT_PERMISSIONS[role]] }
}

/** Interesses conhecidos (de utilizadores, eventos, …), para sugerir no formulário. */
export function interessesDisponiveis(db: AppData, selected: string[] = []): string[] {
  const all = new Set<string>()
  for (const user of db.users) for (const interest of user.interests ?? []) all.add(interest)
  for (const event of db.events) for (const interest of event.interests ?? []) all.add(interest)
  // Inclui os já escolhidos, mesmo que sejam novos e ainda não existam nos dados.
  for (const interest of selected) all.add(interest)
  return [...all].sort((a, b) => a.localeCompare(b, 'pt'))
}

/** Valida o formulário: nome, email institucional único e campos próprios do papel. */
export function validarUtilizador(db: AppData, form: UtilizadorForm, ignoreId?: string): ErrosUtilizador {
  const errors: ErrosUtilizador = {}
  const name = form.name.trim()
  const email = form.email.trim().toLowerCase()

  if (!name) errors.name = t('formUtilizador.erroNome')
  // Exige pelo menos nome e apelido.
  else if (name.split(/\s+/).length < 2) errors.name = t('formUtilizador.erroApelido')

  if (!email) errors.email = t('formUtilizador.erroEmail')
  else if (!EMAIL_PATTERN.test(email)) errors.email = t('formUtilizador.erroEmailUpb')
  // O email identifica a conta no login, por isso não pode repetir (exceto a própria conta, ao editar).
  else if (db.users.some((user) => user.id !== ignoreId && user.email.toLowerCase() === email)) {
    errors.email = t('formUtilizador.erroEmailExiste')
  }

  // Os campos obrigatórios dependem do papel: curso e ano no estudante, entidade no staff.
  if (form.role === 'estudante') {
    if (!form.course) errors.course = t('formUtilizador.erroCurso')
    if (!form.year) errors.year = t('formUtilizador.erroAno')
  } else if (!form.entity.trim()) {
    errors.entity = t('formUtilizador.erroEntidade')
  }

  // Comparação de texto `AAAA-MM-DD` funciona como comparação de datas.
  if (form.validUntil && form.validUntil < now().slice(0, 10)) errors.validUntil = t('formUtilizador.erroValidade')
  return errors
}

/** Iniciais para o avatar. */
function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  // Primeira letra do primeiro e do último nome.
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return `${first}${last}`.toUpperCase()
}

/** Mantém o rótulo personalizado do papel se o papel não mudou. */
function roleLabelFor(previous: User | null, role: Role) {
  return previous && previous.role === role ? previous.roleLabel : papelGravado(role)
}

/** Constrói o objeto `User` a partir do formulário, conforme o papel. */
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

  // O tipo de utilizador muda com o papel: estudante e staff têm campos diferentes.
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
    position: previous && previous.role !== 'estudante' ? previous.position : papelGravado(form.role),
    bio: previous && previous.role !== 'estudante' ? previous.bio : '',
    contact: previous && previous.role !== 'estudante' ? previous.contact : '',
    linkedin: previous && previous.role !== 'estudante' ? previous.linkedin : '',
  }
  return staff
}

/** Acrescenta uma entrada ao histórico da conta. */
export function registarHistorico(user: User, title: string, by: string) {
  const entry: UserHistoryEntry = {
    id: `h-${Date.now().toString(36)}-${(user.history?.length ?? 0) + 1}`,
    title,
    by,
    at: now(),
  }
  // Cria um array novo em vez de alterar o anterior.
  user.history = [...(user.history ?? []), entry]
}

/** Cria uma conta nova e regista-a no histórico. Só para administradores. */
export async function criarUtilizador(adminId: string, form: UtilizadorForm): Promise<User> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const errors = validarUtilizador(db, form)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))

  // O id é gerado a partir do nome, ex.: `u-ana-silva`.
  const user = construir(null, uniqueId(`u ${form.name}`, db.users), form)
  user.createdAt = now()
  registarHistorico(user, `Conta criada como ${papelGravado(form.role)}`, admin.name)
  db.users.push(user)

  // Mensagem de boas-vindas opcional, só para contas ativas.
  if (form.welcome && user.status === 'ativo') {
    pushNotification(db, user.id, `Boas-vindas à UPB Connect, ${user.name.split(' ')[0]}!`, 'aviso', 'Conta', null)
  }

  saveDb(db)
  return user
}

/** Compara duas listas ignorando a ordem. */
const sameList = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

/** Lista legível do que mudou entre o utilizador e o formulário, para o histórico e para o aviso. */
export function alteracoes(user: User, form: UtilizadorForm, language: Language = getCurrentLanguage()): string[] {
  // As alterações ficam no histórico e na notificação em português; o ecrã mostra-as no idioma atual.
  const say = (key: MessageKey, vars?: MessageVars) => translate(language, key, vars)
  const current = formularioDoUtilizador(user)
  const changes: string[] = []
  // Uma mudança de papel já inclui as permissões; só se comparam permissões quando o papel se mantém.
  if (current.role !== form.role) changes.push(say('alteracao.papel', { role: say(ROLE_LABEL_KEYS[form.role]) }))
  else if (form.role !== 'admin' && !sameList(current.permissions, form.permissions)) changes.push(say('alteracao.permissoes'))
  if (form.role !== 'estudante' && (current.scopeGroupId !== form.scopeGroupId || current.validUntil !== form.validUntil)) {
    changes.push(say('alteracao.ambito'))
  }
  if (!sameList(current.interests, form.interests)) changes.push(say('alteracao.interesses'))
  // Os campos de dados a comparar dependem do papel.
  const data = form.role === 'estudante'
    ? [current.course !== form.course, current.year !== form.year, current.international !== form.international]
    : [current.entity !== form.entity.trim()]
  if (
    current.name !== form.name.trim() ||
    current.email !== form.email.trim().toLowerCase() ||
    (current.role === form.role && data.some(Boolean))
  ) {
    changes.push(say('alteracao.dados'))
  }
  return changes
}

/** Guarda a edição de um utilizador, regista o histórico e, se pedido, avisa-o. */
export async function editarUtilizador(
  adminId: string,
  userId: string,
  form: UtilizadorForm,
  avisar: boolean,
): Promise<{ user: User; changes: string[] }> {
  const db = await loadDb()
  const admin = requireRole(db, adminId, ['admin'])
  const index = db.users.findIndex((item) => item.id === userId)
  if (index === -1) throw new Error(t('erro.utilizadorNaoEncontrado'))
  const previous = db.users[index]
  // Impede o administrador de perder o acesso por engano.
  if (previous.id === admin.id && form.role !== 'admin') throw new Error(t('erro.proprioPapel'))

  const errors = validarUtilizador(db, form, userId)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))

  // Em português para o histórico e a notificação; no idioma atual para devolver ao ecrã.
  const changes = alteracoes(previous, form, 'pt')
  const shownChanges = alteracoes(previous, form)
  // Sem alterações não grava nem regista histórico.
  if (changes.length === 0) return { user: previous, changes: shownChanges }

  // Reconstrói o utilizador (o tipo pode mudar com o papel), mantendo o id.
  const user = construir(previous, previous.id, form)
  for (const change of changes) registarHistorico(user, change, admin.name)
  db.users[index] = user

  // Avisa o utilizador das alterações, se pedido (nunca o próprio administrador).
  if (avisar && user.id !== admin.id) {
    pushNotification(db, user.id, `A administração atualizou a tua conta: ${changes.join(' · ')}`, 'aviso', 'Conta', null)
  }

  saveDb(db)
  return { user, changes: shownChanges }
}

/**
 * Histórico da conta, completado com entradas derivadas (ex.: pedidos de criação de grupo), do mais recente para o mais antigo.
 */
export function historicoDoUtilizador(db: AppData, user: User): UserHistoryEntry[] {
  const entries: UserHistoryEntry[] = [...(user.history ?? [])]
  // Acrescenta o pedido de permissão em curso, que não fica guardado no histórico da conta.
  for (const group of db.groups) {
    if (group.status === 'pendente' && group.requestedBy === user.id && user.status === 'pedido-pendente' && group.submittedAt) {
      entries.push({ id: `pedido-${group.id}`, title: 'Pedido de permissão de organizador', by: user.name, at: group.submittedAt })
    }
  }
  // Mais recentes primeiro; o `reverse` mantém a ordem de inserção quando as datas são iguais.
  return entries.reverse().sort((a, b) => toTime(b.at) - toTime(a.at))
}
