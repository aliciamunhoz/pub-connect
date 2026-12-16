import type { AppData, Opportunity, OpportunityType } from '../types'
import type { NovaOportunidade } from './admin'
import { opportunityTypeLabel } from '../i18n/labels'
import { t } from '../i18n/translate'
import { OPPORTUNITY_TYPE_LABELS, now } from './utils'

/** Formulário de oportunidade do administrador. */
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

/** Campos validados no formulário. */
export type CampoOportunidade = 'type' | 'entity' | 'title' | 'summary' | 'deadline' | 'applyUrl'

/** Mensagem de erro por campo. */
export type ErrosOportunidade = Partial<Record<CampoOportunidade, string>>

/** Campos obrigatórios para publicar. */
export const CAMPOS_OPORTUNIDADE: CampoOportunidade[] = ['type', 'entity', 'title', 'summary', 'deadline', 'applyUrl']

/** Opções do select de tipo; o rótulo é um getter, para sair no idioma atual. */
export const TIPOS_OPORTUNIDADE = (Object.keys(OPPORTUNITY_TYPE_LABELS) as OpportunityType[]).map((value) => ({
  value,
  get label() {
    return opportunityTypeLabel({ type: value, typeLabel: OPPORTUNITY_TYPE_LABELS[value] })
  },
}))

/** Opção do público-alvo que substitui os cursos individuais. */
export const TODOS_OS_CURSOS = 'Todos os cursos'

/** Cursos que podem ser escolhidos individualmente. */
export const CURSOS_PUBLICO = ['Eng. Informática', 'Eng. Civil', 'Design', 'Gestão']

/** Chips do público-alvo. */
export const PUBLICO_ALVO = [...CURSOS_PUBLICO, TODOS_OS_CURSOS, '2.º ano ou superior', 'Internacionais']

/** Formulário vazio para uma nova oportunidade. */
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

/** Liga ou desliga um chip do público-alvo. "Todos os cursos" e os cursos individuais excluem-se mutuamente. */
export function alternarPublico(current: string[], option: string): string[] {
  // Clicar num chip já escolhido desliga-o.
  if (current.includes(option)) return current.filter((item) => item !== option)
  // Escolher "Todos os cursos" remove os cursos individuais…
  if (option === TODOS_OS_CURSOS) return [...current.filter((item) => !CURSOS_PUBLICO.includes(item)), option]
  // …e escolher um curso remove "Todos os cursos".
  if (CURSOS_PUBLICO.includes(option)) return [...current.filter((item) => item !== TODOS_OS_CURSOS), option]
  return [...current, option]
}

/** Quantos estudantes ativos têm um interesse. */
export function interessadosEm(db: AppData, interest: string): number {
  if (!interest) return 0
  return db.users.filter(
    (user) => user.role === 'estudante' && user.status === 'ativo' && (user.interests ?? []).includes(interest),
  ).length
}

/** Preenche o formulário a partir de uma oportunidade existente. */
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

/** Valida o formulário: campos obrigatórios, prazo no futuro e link válido. */
export function validarOportunidade(form: OportunidadeForm, rascunho = false, prazoOriginal?: string): ErrosOportunidade {
  const errors: ErrosOportunidade = {}
  if (!form.type) errors.type = t('formOportunidade.erroTipo')
  if (!form.entity.trim()) errors.entity = t('formOportunidade.erroEntidade')
  if (!form.title.trim()) errors.title = t('formOportunidade.erroTitulo')
  // Num rascunho a descrição pode ficar para depois.
  if (!rascunho && !form.summary.trim()) errors.summary = t('formOportunidade.erroDescricao')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.deadline)) errors.deadline = t('formOportunidade.erroPrazo')
  // Ao editar, um prazo antigo que não foi mudado continua a ser aceite.
  else if (!rascunho && form.deadline !== prazoOriginal && form.deadline < now().slice(0, 10)) errors.deadline = t('formOportunidade.erroPrazoPassado')
  const url = form.applyUrl.trim()
  if (url && !/^https?:\/\/\S+\.\S+$/.test(url)) errors.applyUrl = t('formOportunidade.erroLink')
  return errors
}

/** Converte o formulário nos dados esperados por `publicarOportunidade`. */
export function paraNovaOportunidade(form: OportunidadeForm, rascunho: boolean): NovaOportunidade {
  if (!form.type) throw new Error(t('erro.escolheTipoOportunidade'))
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
