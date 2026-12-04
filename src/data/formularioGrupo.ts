import type { AppData, Group, GroupFrequency, GroupType, GroupVisibility, StudentUser } from '../types'
import { normalizeText } from './agenda'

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

export type ErrosGrupo = Partial<Record<CampoGrupo, string>>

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

export const CAMPOS_RASCUNHO_GRUPO: CampoGrupo[] = ['name', 'type']

export const NAME_MAX = 60

export const GROUP_TYPE_LABELS: Record<GroupType, string> = {
  'grupo-estudo': 'Grupo de estudo',
  nucleo: 'Núcleo de estudantes',
  associacao: 'Associação académica',
  clube: 'Clube temático',
}

export const GROUP_TYPE_OPTIONS = (Object.keys(GROUP_TYPE_LABELS) as GroupType[]).map((value) => ({
  value,
  label: GROUP_TYPE_LABELS[value],
}))

export const FREQUENCY_OPTIONS: { value: GroupFrequency; label: string }[] = [
  { value: 'semanal', label: 'Semanal' },
  { value: 'quinzenal', label: 'Quinzenal' },
  { value: 'mensal', label: 'Mensal' },
]

export const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']

const WEEKDAY_PLURAL = ['Domingos', 'Segundas', 'Terças', 'Quartas', 'Quintas', 'Sextas', 'Sábados']

export const WEEKDAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((value) => ({ value: String(value), label: WEEKDAYS[value] }))

export const YEAR_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: `${value}.º ano` }))

export const VISIBILITY_OPTIONS: { value: GroupVisibility; label: string }[] = [
  { value: 'publico', label: 'Público' },
  { value: 'convite', label: 'Só por convite' },
]

const STOPWORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em'])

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

export function formularioDoGrupo(group: Group): GrupoForm {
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

export function iniciaisDoGrupo(name: string): string {
  const cleaned = name.replace(/^\s*grupo(\s+de\s+estudo)?\s*/i, '')
  const words = cleaned
    .split(/\s+/)
    .filter((word) => word && !STOPWORDS.has(word.toLowerCase()))
  const letters = words.slice(0, 2).map((word) => word[0].toUpperCase())
  return letters.join('') || name.trim().slice(0, 2).toUpperCase()
}

export function horarioLabel(form: Pick<GrupoForm, 'frequency' | 'weekday' | 'time'>): string | null {
  if (form.weekday === '' || !form.time) return null
  const day = WEEKDAY_PLURAL[Number(form.weekday)]
  const prefix = form.frequency === 'quinzenal' ? `${day} alternadas` : form.frequency === 'mensal' ? `Uma vez por mês, às ${day.toLowerCase()}` : day
  return `${prefix} às ${form.time}`
}

export function conflitoDeSala(db: AppData, form: GrupoForm, ignoreId?: string): Group | null {
  if (!form.locationId || form.weekday === '' || !form.time) return null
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

export function validarGrupo(db: AppData, form: GrupoForm, ignoreId?: string): ErrosGrupo {
  const errors: ErrosGrupo = {}
  const name = form.name.trim()

  if (!name) errors.name = 'Erro: indica o nome do grupo'
  else if (name.length < 5) errors.name = 'Erro: o nome tem de ter pelo menos 5 caracteres'
  else if (name.length > NAME_MAX) errors.name = `Erro: o nome não pode ter mais de ${NAME_MAX} caracteres`
  else if (
    db.groups.some(
      (group) => group.id !== ignoreId && group.status !== 'arquivado' && normalizeText(group.name) === normalizeText(name),
    )
  ) {
    errors.name = 'Erro: já existe um grupo com este nome'
  }

  if (!form.type) errors.type = 'Erro: seleciona o tipo de grupo'
  if (!form.topic.trim()) errors.topic = 'Erro: indica a unidade curricular ou o tema'
  if (!form.description.trim()) errors.description = 'Erro: descreve o grupo'
  else if (form.description.trim().length < 20) errors.description = 'Erro: a descrição tem de ter pelo menos 20 caracteres'

  if (!form.frequency) errors.frequency = 'Erro: seleciona a frequência'
  if (form.weekday === '') errors.weekday = 'Erro: seleciona o dia'
  if (!form.time) errors.time = 'Erro: indica a hora'

  if (!form.locationId) errors.locationId = 'Erro: seleciona o local'
  else {
    const conflict = conflitoDeSala(db, form, ignoreId)
    if (conflict) errors.locationId = `Erro: a sala já está ocupada a essa hora (${conflict.name})`
  }

  if (form.online) {
    if (!form.onlineUrl.trim()) errors.onlineUrl = 'Erro: indica o link da reunião online'
    else if (!/^https:\/\/\S+\.\S+/.test(form.onlineUrl.trim())) errors.onlineUrl = 'Erro: o link tem de começar por https://'
  }

  if (form.memberLimit.trim()) {
    const limit = Number(form.memberLimit)
    if (!Number.isInteger(limit) || limit < 2) errors.memberLimit = 'Erro: o limite tem de ser um número inteiro maior que 1'
    else if (limit < form.invitedIds.length) errors.memberLimit = 'Erro: o limite é menor do que o número de convidados'
  }

  if (!form.rulesAccepted) errors.rulesAccepted = 'Erro: tens de aceitar as regras de utilização'

  return errors
}

export function checklistGrupo(errors: ErrosGrupo) {
  return [
    { id: 'nome', label: 'Nome e tema', done: !errors.name && !errors.type && !errors.topic },
    { id: 'descricao', label: 'Descrição', done: !errors.description },
    {
      id: 'horario',
      label: 'Horário e local',
      done: !errors.frequency && !errors.weekday && !errors.time && !errors.locationId && !errors.onlineUrl,
    },
    { id: 'regras', label: 'Regras aceites', done: !errors.rulesAccepted },
  ]
}

export function pesquisarEstudantes(db: AppData, query: string, exclude: string[], limit = 5): StudentUser[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  return db.users
    .filter((user): user is StudentUser => user.role === 'estudante' && !exclude.includes(user.id))
    .filter((user) => {
      const haystack = normalizeText(`${user.name} ${user.email}`)
      return terms.every((term) => haystack.includes(term))
    })
    .slice(0, limit)
}
