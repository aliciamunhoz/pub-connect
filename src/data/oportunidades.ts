import type { ChipTone } from '../components/ui/Chip'
import type { AppData, Opportunity, OpportunityType, User } from '../types'
import { toTime } from '../utils/format'
import { normalizeText } from './agenda'

/** Filtro por tipo de oportunidade; `todas` mostra tudo. */
export type OpportunityFilter = OpportunityType | 'todas'

/** Chips de filtro do Centro de Oportunidades. */
export const OPPORTUNITY_FILTERS: { value: OpportunityFilter; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'estagio', label: 'Estágios' },
  { value: 'voluntariado', label: 'Voluntariado' },
  { value: 'bolsa', label: 'Bolsas' },
  { value: 'investigacao', label: 'Investigação' },
  { value: 'mobilidade', label: 'Mobilidade' },
]

/** Rótulo curto de cada tipo. */
export const OPPORTUNITY_SHORT_LABEL: Record<OpportunityType, string> = {
  estagio: 'Estágio',
  voluntariado: 'Voluntariado',
  bolsa: 'Bolsa',
  investigacao: 'Investigação',
  mobilidade: 'Mobilidade',
}

/** Cor do chip de cada tipo. */
export const OPPORTUNITY_TYPE_TONE: Record<OpportunityType, ChipTone> = {
  estagio: 'info',
  voluntariado: 'success',
  bolsa: 'warning',
  investigacao: 'accent',
  mobilidade: 'primary',
}

/** Um dia em milissegundos. */
const DAY = 86400000

/** Valida o filtro lido do URL. */
export function isOpportunityFilter(value: string | null): value is OpportunityFilter {
  return OPPORTUNITY_FILTERS.some((item) => item.value === value)
}

/** Meia-noite do dia de referência. */
function startOfToday(reference: number): number {
  const date = new Date(reference)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** Dias até ao fim do prazo (negativo se já passou). */
export function daysLeft(opportunity: Opportunity, reference = Date.now()): number {
  return Math.round((toTime(opportunity.deadline) - startOfToday(reference)) / DAY)
}

/** Oportunidade ativa e ainda dentro do prazo. */
export function isOpen(opportunity: Opportunity, reference = Date.now()): boolean {
  return opportunity.status === 'ativa' && daysLeft(opportunity, reference) >= 0
}

/** Texto do prazo, ex.: "Termina hoje"; `null` quando faltam mais de 14 dias. */
export function deadlineLabel(opportunity: Opportunity, reference = Date.now()): string | null {
  const days = daysLeft(opportunity, reference)
  if (days < 0) return 'Candidaturas encerradas'
  if (days === 0) return 'Termina hoje'
  if (days === 1) return 'Termina amanhã'
  if (days <= 14) return `Termina em ${days} dias`
  return null
}

/** Oportunidades que o estudante pode ver. */
export function oportunidadesVisiveis(db: AppData): Opportunity[] {
  return db.opportunities.filter((item) => item.status === 'ativa')
}

/** Devolve a oportunidade só se estiver ativa. */
export function oportunidadeParaEstudante(db: AppData, opportunityId: string): Opportunity | null {
  return db.opportunities.find((item) => item.id === opportunityId && item.status === 'ativa') ?? null
}

/** Filtra por tipo e por pesquisa. Todas as palavras têm de aparecer. */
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

/** Oportunidades guardadas pelo estudante. */
export function guardadasPor(items: Opportunity[], userId: string): Opportunity[] {
  return items.filter((item) => item.savedBy.includes(userId))
}

/** Oportunidades recomendadas e os interesses que levaram à recomendação. */
export type Recomendacoes = { items: Opportunity[]; interests: string[] }

/**
 * Oportunidades abertas e não guardadas com etiquetas em comum com os interesses do estudante, as mais relevantes primeiro.
 */
export function recomendadasPara(items: Opportunity[], user: User, limit = 2): Recomendacoes {
  const interests = user.interests ?? []
  const ranked = items
    .filter((item) => !item.savedBy.includes(user.id) && isOpen(item))
    // Interesses do estudante que coincidem com as etiquetas da oportunidade.
    .map((item) => ({ item, shared: item.tags.filter((tag) => interests.includes(tag)) }))
    .filter(({ shared }) => shared.length > 0)
    // Mais interesses em comum primeiro; em empate, o prazo mais próximo.
    .sort((a, b) => b.shared.length - a.shared.length || toTime(a.item.deadline) - toTime(b.item.deadline))
    .slice(0, limit)
  // Interesses que justificam as recomendações, mostrados como "Porque gostas de …".
  const used = interests.filter((interest) => ranked.some(({ shared }) => shared.includes(interest)))
  return { items: ranked.map(({ item }) => item), interests: used }
}
