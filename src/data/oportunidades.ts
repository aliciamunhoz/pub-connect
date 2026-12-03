import type { ChipTone } from '../components/ui/Chip'
import type { AppData, Opportunity, OpportunityType, User } from '../types'
import { toTime } from '../utils/format'
import { normalizeText } from './agenda'

export type OpportunityFilter = OpportunityType | 'todas'

export const OPPORTUNITY_FILTERS: { value: OpportunityFilter; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'estagio', label: 'Estágios' },
  { value: 'voluntariado', label: 'Voluntariado' },
  { value: 'bolsa', label: 'Bolsas' },
  { value: 'investigacao', label: 'Investigação' },
  { value: 'mobilidade', label: 'Mobilidade' },
]

export const OPPORTUNITY_SHORT_LABEL: Record<OpportunityType, string> = {
  estagio: 'Estágio',
  voluntariado: 'Voluntariado',
  bolsa: 'Bolsa',
  investigacao: 'Investigação',
  mobilidade: 'Mobilidade',
}

export const OPPORTUNITY_TYPE_TONE: Record<OpportunityType, ChipTone> = {
  estagio: 'info',
  voluntariado: 'success',
  bolsa: 'warning',
  investigacao: 'accent',
  mobilidade: 'primary',
}

const DAY = 86400000

export function isOpportunityFilter(value: string | null): value is OpportunityFilter {
  return OPPORTUNITY_FILTERS.some((item) => item.value === value)
}

function startOfToday(reference: number): number {
  const date = new Date(reference)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function daysLeft(opportunity: Opportunity, reference = Date.now()): number {
  return Math.round((toTime(opportunity.deadline) - startOfToday(reference)) / DAY)
}

export function isOpen(opportunity: Opportunity, reference = Date.now()): boolean {
  return opportunity.status === 'ativa' && daysLeft(opportunity, reference) >= 0
}

export function deadlineLabel(opportunity: Opportunity, reference = Date.now()): string | null {
  const days = daysLeft(opportunity, reference)
  if (days < 0) return 'Candidaturas encerradas'
  if (days === 0) return 'Termina hoje'
  if (days === 1) return 'Termina amanhã'
  if (days <= 14) return `Termina em ${days} dias`
  return null
}

export function oportunidadesVisiveis(db: AppData): Opportunity[] {
  return db.opportunities.filter((item) => item.status === 'ativa')
}

export function oportunidadeParaEstudante(db: AppData, opportunityId: string): Opportunity | null {
  return db.opportunities.find((item) => item.id === opportunityId && item.status === 'ativa') ?? null
}

export function filtrarOportunidades(items: Opportunity[], type: OpportunityFilter, query: string): Opportunity[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return items.filter((item) => {
    if (type !== 'todas' && item.type !== type) return false
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [item.title, item.typeLabel, OPPORTUNITY_SHORT_LABEL[item.type], item.entity, item.summary, ...item.tags].join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}

export function guardadasPor(items: Opportunity[], userId: string): Opportunity[] {
  return items.filter((item) => item.savedBy.includes(userId))
}

export type Recomendacoes = { items: Opportunity[]; interests: string[] }

export function recomendadasPara(items: Opportunity[], user: User, limit = 2): Recomendacoes {
  const interests = user.interests ?? []
  const ranked = items
    .filter((item) => !item.savedBy.includes(user.id) && isOpen(item))
    .map((item) => ({ item, shared: item.tags.filter((tag) => interests.includes(tag)) }))
    .filter(({ shared }) => shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || toTime(a.item.deadline) - toTime(b.item.deadline))
    .slice(0, limit)
  const used = interests.filter((interest) => ranked.some(({ shared }) => shared.includes(interest)))
  return { items: ranked.map(({ item }) => item), interests: used }
}
