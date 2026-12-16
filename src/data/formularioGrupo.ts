import type { AppData, Group, GroupFrequency, GroupType, GroupVisibility, StudentUser } from '../types'
import { normalizeText } from './agenda'
import { getCurrentLanguage, option, t } from '../i18n/translate'
import type { Language } from '../types'

/** Formulário de criação/edição de grupo do organizador. Os campos são texto, tal como vêm dos inputs. */
export type GrupoForm = {
  name: string
  type: GroupType | ''
  topic: string
  course: string
  year: string
  description: string
  tags: string[]
  frequency: GroupFrequency | ''
  weekday: string
  time: string
  locationId: string
  online: boolean
  onlineUrl: string
  memberLimit: string
  visibility: GroupVisibility
  requiresApproval: boolean
  invitedIds: string[]
  rulesAccepted: boolean
}

/** Campos validados no formulário de grupo. */
export type CampoGrupo =
  | 'name'
  | 'type'
  | 'topic'
  | 'description'
  | 'frequency'
  | 'weekday'
  | 'time'
  | 'locationId'
  | 'onlineUrl'
  | 'memberLimit'
  | 'rulesAccepted'

/** Mensagem de erro por campo. */
export type ErrosGrupo = Partial<Record<CampoGrupo, string>>

/** Campos obrigatórios para submeter o grupo à aprovação. */
export const CAMPOS_GRUPO: CampoGrupo[] = [
  'name',
  'type',
  'topic',
  'description',
  'frequency',
  'weekday',
  'time',
  'locationId',
  'onlineUrl',
  'memberLimit',
  'rulesAccepted',
]

/** Campos mínimos para guardar um rascunho. */
export const CAMPOS_RASCUNHO_GRUPO: CampoGrupo[] = ['name', 'type']

/** Comprimento máximo do nome do grupo. */
export const NAME_MAX = 60

/** Rótulo de cada tipo de grupo. */
export const GROUP_TYPE_LABELS: Record<GroupType, string> = {
  'grupo-estudo': 'Grupo de estudo',
  nucleo: 'Núcleo de estudantes',
  associacao: 'Associação académica',
  clube: 'Clube temático',
}

/** Opções do select de tipo de grupo. */
export const GROUP_TYPE_OPTIONS = (Object.keys(GROUP_TYPE_LABELS) as GroupType[]).map((value) => ({
  value,
  label: GROUP_TYPE_LABELS[value],
}))

/** Opções de frequência dos encontros. */
export const FREQUENCY_OPTIONS: { value: GroupFrequency; label: string }[] = [
  option('semanal', 'formGrupo.semanal'),
  option('quinzenal', 'formGrupo.quinzenal'),
  option('mensal', 'formGrupo.mensal'),
]

/** Dias da semana em cada idioma, indexados como `Date.getDay()` (0 = domingo). */
const WEEKDAYS: Record<Language, string[]> = {
  pt: ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}

/** Dias no plural, para textos como "Terças às 18:00" / "Tuesdays at 18:00". */
const WEEKDAY_PLURAL: Record<Language, string[]> = {
  pt: ['Domingos', 'Segundas', 'Terças', 'Quartas', 'Quintas', 'Sextas', 'Sábados'],
  en: ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'],
}

/** Opções do select de dia, começando à segunda-feira. O rótulo é um getter para seguir o idioma atual. */
export const WEEKDAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((value) => ({
  value: String(value),
  get label() {
    return WEEKDAYS[getCurrentLanguage()][value]
  },
}))

/** Opções de ano curricular. */
export const YEAR_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({
  value: String(value),
  get label() {
    return t('comum.ano', { year: value })
  },
}))

/** Opções de visibilidade do grupo. */
export const VISIBILITY_OPTIONS: { value: GroupVisibility; label: string }[] = [
  option('publico', 'formGrupo.publico'),
  option('convite', 'formGrupo.convite'),
]

/** Palavras ignoradas ao gerar as iniciais do grupo. */
const STOPWORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em'])

/** Formulário vazio para um novo grupo. */
export function formularioGrupoVazio(): GrupoForm {
  return {
    name: '',
    type: 'grupo-estudo',
    topic: '',
    course: '',
    year: '',
    description: '',
    tags: [],
    frequency: '',
    weekday: '',
    time: '',
    locationId: '',
    online: false,
    onlineUrl: '',
    memberLimit: '',
    visibility: 'publico',
    requiresApproval: false,
    invitedIds: [],
    rulesAccepted: false,
  }
}

/** Preenche o formulário a partir de um grupo existente. */
export function formularioDoGrupo(group: Group): GrupoForm {
  // Parte do formulário vazio para os campos que o grupo não guarda (ex.: aceitar regras).
  return {
    ...formularioGrupoVazio(),
    name: group.name,
    type: group.type,
    topic: group.topic ?? '',
    course: group.course ?? '',
    year: group.year ? String(group.year) : '',
    description: group.description,
    tags: group.tags ?? [],
    frequency: group.meeting?.frequency ?? '',
    weekday: group.meeting ? String(group.meeting.weekday) : '',
    time: group.meeting?.time ?? '',
    locationId: group.meeting?.locationId ?? '',
    online: group.meeting?.online ?? false,
    onlineUrl: group.meeting?.onlineUrl ?? '',
    memberLimit: group.memberLimit ? String(group.memberLimit) : '',
    visibility: group.visibility ?? 'publico',
    requiresApproval: group.access === 'pedido',
    invitedIds: group.invitedIds ?? [],
  }
}

/** Iniciais do grupo para o avatar, ignorando o prefixo "Grupo de estudo" e palavras como "de" ou "e". */
export function iniciaisDoGrupo(name: string): string {
  // "Grupo de estudo de Cálculo" → "Cálculo", para as iniciais serem do tema.
  const cleaned = name.replace(/^\s*grupo(\s+de\s+estudo)?\s*/i, '')
  const words = cleaned
    .split(/\s+/)
    .filter((word) => word && !STOPWORDS.has(word.toLowerCase()))
  const letters = words.slice(0, 2).map((word) => word[0].toUpperCase())
  // Se não sobrar nenhuma palavra, usa as duas primeiras letras do nome.
  return letters.join('') || name.trim().slice(0, 2).toUpperCase()
}

/** Texto do horário, ex.: "Terças às 18:00"; `null` se faltar o dia ou a hora. */
export function horarioLabel(form: Pick<GrupoForm, 'frequency' | 'weekday' | 'time'>): string | null {
  if (form.weekday === '' || !form.time) return null
  // O dia vem do select como texto ("0" a "6").
  const language = getCurrentLanguage()
  const index = Number(form.weekday)
  const days = WEEKDAY_PLURAL[language][index]
  // `day` (singular) serve para o inglês "Every other Tuesday".
  const vars = { days, day: WEEKDAYS[language][index], time: form.time }
  if (form.frequency === 'quinzenal') return t('formGrupo.horarioQuinzenal', vars)
  if (form.frequency === 'mensal') return t('formGrupo.horarioMensal', { ...vars, days: days.toLowerCase() })
  return t('formGrupo.horario', vars)
}

/** Outro grupo ativo que já usa a mesma sala no mesmo dia e hora. */
export function conflitoDeSala(db: AppData, form: GrupoForm, ignoreId?: string): Group | null {
  // Sem sala, dia e hora ainda não há como haver conflito.
  if (!form.locationId || form.weekday === '' || !form.time) return null
  // Conflito: outro grupo ativo ou pendente na mesma sala, no mesmo dia e à mesma hora.
  return (
    db.groups.find(
      (group) =>
        group.id !== ignoreId &&
        ['ativo', 'pendente'].includes(group.status) &&
        group.meeting?.locationId === form.locationId &&
        group.meeting.weekday === Number(form.weekday) &&
        group.meeting.time === form.time,
    ) ?? null
  )
}

/** Valida o formulário de grupo: nome único, tipo, descrição, horário, sala livre e limites. */
export function validarGrupo(db: AppData, form: GrupoForm, ignoreId?: string): ErrosGrupo {
  const errors: ErrosGrupo = {}
  const name = form.name.trim()

  if (!name) errors.name = t('formGrupo.erroNome')
  // Grupos arquivados não contam, para o nome poder ser reutilizado.
  else if (name.length < 5) errors.name = t('formGrupo.erroNomeCurto')
  else if (name.length > NAME_MAX) errors.name = t('formGrupo.erroNomeLongo', { max: NAME_MAX })
  else if (
    db.groups.some(
      (group) => group.id !== ignoreId && group.status !== 'arquivado' && normalizeText(group.name) === normalizeText(name),
    )
  ) {
    errors.name = t('formGrupo.erroNomeRepetido')
  }

  if (!form.type) errors.type = t('formGrupo.erroTipo')
  if (!form.topic.trim()) errors.topic = t('formGrupo.erroTema')
  if (!form.description.trim()) errors.description = t('formGrupo.erroDescricao')
  else if (form.description.trim().length < 20) errors.description = t('formGrupo.erroDescricaoCurta')

  if (!form.frequency) errors.frequency = t('formGrupo.erroFrequencia')
  if (form.weekday === '') errors.weekday = t('formGrupo.erroDia')
  if (!form.time) errors.time = t('formGrupo.erroHora')

  // A sala é obrigatória e não pode estar ocupada no mesmo horário.
  if (!form.locationId) errors.locationId = t('formGrupo.erroLocal')
  else {
    const conflict = conflitoDeSala(db, form, ignoreId)
    if (conflict) errors.locationId = t('formGrupo.erroSalaOcupada', { name: conflict.name })
  }

  // Encontros online exigem um link https válido.
  if (form.online) {
    if (!form.onlineUrl.trim()) errors.onlineUrl = t('formGrupo.erroLink')
    else if (!/^https:\/\/\S+\.\S+/.test(form.onlineUrl.trim())) errors.onlineUrl = t('formGrupo.erroLinkHttps')
  }

  // O limite é opcional, mas tem de caber pelo menos os convidados.
  if (form.memberLimit.trim()) {
    const limit = Number(form.memberLimit)
    if (!Number.isInteger(limit) || limit < 2) errors.memberLimit = t('formGrupo.erroLimite')
    else if (limit < form.invitedIds.length) errors.memberLimit = t('formGrupo.erroLimiteConvidados')
  }

  if (!form.rulesAccepted) errors.rulesAccepted = t('formGrupo.erroRegras')

  return errors
}

/** Lista de verificação mostrada ao lado do formulário. */
export function checklistGrupo(errors: ErrosGrupo) {
  return [
    { id: 'nome', label: t('formGrupo.checkNome'), done: !errors.name && !errors.type && !errors.topic },
    { id: 'descricao', label: t('formGrupo.checkDescricao'), done: !errors.description },
    {
      id: 'horario',
      label: t('formGrupo.checkHorario'),
      done: !errors.frequency && !errors.weekday && !errors.time && !errors.locationId && !errors.onlineUrl,
    },
    { id: 'regras', label: t('formGrupo.checkRegras'), done: !errors.rulesAccepted },
  ]
}

/** Pesquisa estudantes por nome ou email para convidar, excluindo os de `exclude`. */
export function pesquisarEstudantes(db: AppData, query: string, exclude: string[], limit = 5): StudentUser[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  // Sem texto não mostra sugestões.
  if (terms.length === 0) return []
  return db.users
    .filter((user): user is StudentUser => user.role === 'estudante' && !exclude.includes(user.id))
    .filter((user) => {
      const haystack = normalizeText(`${user.name} ${user.email}`)
      return terms.every((term) => haystack.includes(term))
    })
    .slice(0, limit)
}
