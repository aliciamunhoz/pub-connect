import type { AppData, Opportunity, OpportunityType } from '../types'
import type { NovaOportunidade } from './admin'
import { OPPORTUNITY_TYPE_LABELS, now } from './utils'

export type OportunidadeForm = {
  type: OpportunityType | ''
  entity: string
  title: string
  summary: string
  deadline: string
  applyUrl: string
  audience: string[]
  interest: string
  notify: boolean
}

export type CampoOportunidade = 'type' | 'entity' | 'title' | 'summary' | 'deadline' | 'applyUrl'

export type ErrosOportunidade = Partial<Record<CampoOportunidade, string>>

export const CAMPOS_OPORTUNIDADE: CampoOportunidade[] = ['type', 'entity', 'title', 'summary', 'deadline', 'applyUrl']

export const TIPOS_OPORTUNIDADE = (Object.keys(OPPORTUNITY_TYPE_LABELS) as OpportunityType[]).map((value) => ({
  value,
  label: OPPORTUNITY_TYPE_LABELS[value],
}))

export const TODOS_OS_CURSOS = 'Todos os cursos'

export const CURSOS_PUBLICO = ['Eng. Informática', 'Eng. Civil', 'Design', 'Gestão']

export const PUBLICO_ALVO = [...CURSOS_PUBLICO, TODOS_OS_CURSOS, '2.º ano ou superior', 'Internacionais']

export function formularioOportunidadeVazio(): OportunidadeForm {
  return {
    type: '',
    entity: '',
    title: '',
    summary: '',
    deadline: '',
    applyUrl: '',
    audience: [TODOS_OS_CURSOS],
    interest: '',
    notify: true,
  }
}

export function alternarPublico(current: string[], option: string): string[] {
  if (current.includes(option)) return current.filter((item) => item !== option)
  if (option === TODOS_OS_CURSOS) return [...current.filter((item) => !CURSOS_PUBLICO.includes(item)), option]
  if (CURSOS_PUBLICO.includes(option)) return [...current.filter((item) => item !== TODOS_OS_CURSOS), option]
  return [...current, option]
}

export function interessadosEm(db: AppData, interest: string): number {
  if (!interest) return 0
  return db.users.filter(
    (user) => user.role === 'estudante' && user.status === 'ativo' && (user.interests ?? []).includes(interest),
  ).length
}

export function formularioDaOportunidade(opportunity: Opportunity): OportunidadeForm {
  return {
    type: opportunity.type,
    entity: opportunity.entity,
    title: opportunity.title,
    summary: opportunity.summary,
    deadline: opportunity.deadline.slice(0, 10),
    applyUrl: opportunity.applyUrl ?? '',
    audience: opportunity.audience?.length ? opportunity.audience : [TODOS_OS_CURSOS],
    interest: opportunity.tags[0] ?? '',
    notify: true,
  }
}

export function validarOportunidade(form: OportunidadeForm, rascunho = false, prazoOriginal?: string): ErrosOportunidade {
  const errors: ErrosOportunidade = {}
  if (!form.type) errors.type = 'Erro: escolhe o tipo de oportunidade'
  if (!form.entity.trim()) errors.entity = 'Erro: indica a entidade'
  if (!form.title.trim()) errors.title = 'Erro: indica o título ou a área'
  if (!rascunho && !form.summary.trim()) errors.summary = 'Erro: descreve a oportunidade'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.deadline)) errors.deadline = 'Erro: indica o prazo de candidatura'
  else if (!rascunho && form.deadline !== prazoOriginal && form.deadline < now().slice(0, 10)) errors.deadline = 'Erro: o prazo não pode ser anterior a hoje'
  const url = form.applyUrl.trim()
  if (url && !/^https?:\/\/\S+\.\S+$/.test(url)) errors.applyUrl = 'Erro: o link tem de começar por http:// ou https://'
  return errors
}

export function paraNovaOportunidade(form: OportunidadeForm, rascunho: boolean): NovaOportunidade {
  if (!form.type) throw new Error('Escolhe o tipo de oportunidade.')
  return {
    type: form.type,
    entity: form.entity,
    title: form.title,
    summary: form.summary,
    deadline: form.deadline,
    applyUrl: form.applyUrl,
    audience: form.audience,
    tags: form.interest ? [form.interest] : [],
    notificarInteresse: form.notify ? form.interest || null : null,
    rascunho,
  }
}
