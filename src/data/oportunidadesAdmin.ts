import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, Opportunity, OpportunityStatus } from '../types'
import { t } from '../i18n/translate'
import { toTime } from '../utils/format'
import { loadDb, saveDb } from './store'
import { validarOportunidade } from './formularioOportunidade'
import type { OportunidadeForm } from './formularioOportunidade'
import { OPPORTUNITY_TYPE_LABELS, now, pushNotification, requireRole } from './utils'

/** Rótulo (traduzido ao ser lido) e cor do badge de cada estado. */
export const OPPORTUNITY_STATUS: Record<OpportunityStatus, { label: string; tone: BadgeTone }> = {
  ativa: {
    get label() {
      return t('estadoOportunidade.ativa')
    },
    tone: 'success',
  },
  rascunho: {
    get label() {
      return t('estadoOportunidade.rascunho')
    },
    tone: 'warning',
  },
  arquivada: {
    get label() {
      return t('estadoOportunidade.arquivada')
    },
    tone: 'danger',
  },
}

/** Oportunidades para o administrador: as atuais primeiro, as arquivadas no fim. */
export function oportunidadesDoAdmin(db: AppData): Opportunity[] {
  const current = db.opportunities.filter((item) => item.status !== 'arquivada')
  const archived = db.opportunities.filter((item) => item.status === 'arquivada')
  // Atuais pelo prazo mais próximo; arquivadas no fim, pelo prazo mais recente.
  return [
    ...current.sort((a, b) => toTime(a.deadline) - toTime(b.deadline)),
    ...archived.sort((a, b) => toTime(b.deadline) - toTime(a.deadline)),
  ]
}

/** Caminho de edição de uma oportunidade no admin. */
export function adminOpportunityPath(opportunityId: string): string {
  return `/admin/oportunidades/${encodeURIComponent(opportunityId)}/editar`
}

/** Arquiva ou reativa uma oportunidade. */
export async function alterarEstadoOportunidade(
  adminId: string,
  opportunityId: string,
  status: Extract<OpportunityStatus, 'ativa' | 'arquivada'>,
): Promise<Opportunity> {
  const db = await loadDb()
  requireRole(db, adminId, ['admin'])
  const opportunity = db.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity) throw new Error(t('erro.oportunidadeNaoEncontrada'))
  if (status === 'arquivada' && opportunity.status === 'arquivada') throw new Error(t('erro.jaArquivada'))
  // Só se reativa uma oportunidade arquivada e com o prazo ainda válido.
  if (status === 'ativa') {
    if (opportunity.status !== 'arquivada') throw new Error(t('erro.naoArquivada'))
    if (opportunity.deadline < now().slice(0, 10)) throw new Error(t('erro.prazoTerminouEditar'))
  }
  opportunity.status = status
  saveDb(db)
  return opportunity
}

/**
 * Quem é avisado ao gravar a edição de uma oportunidade (só quando está ativa).
 * `seguidores`: quem a guardou ou se candidatou (sempre avisados, sem repetir pessoas).
 * `interessados`: se o formulário pedir aviso, os estudantes ativos com o interesse escolhido que ainda não a seguiam.
 * Usado no aviso de confirmação e na gravação, para os dois números serem sempre iguais.
 */
export function destinatariosDaEdicao(
  db: AppData,
  opportunity: Opportunity,
  form: Pick<OportunidadeForm, 'notify' | 'interest'>,
): { seguidores: Set<string>; interessados: string[] } {
  if (opportunity.status !== 'ativa') return { seguidores: new Set(), interessados: [] }
  const seguidores = new Set([...opportunity.savedBy, ...(opportunity.appliedBy ?? [])])
  const interessados =
    form.notify && form.interest
      ? db.users
          .filter(
            (user) =>
              user.role === 'estudante' &&
              user.status === 'ativo' &&
              !seguidores.has(user.id) &&
              (user.interests ?? []).includes(form.interest),
          )
          .map((user) => user.id)
      : []
  return { seguidores, interessados }
}

/** Resultado da edição: a oportunidade, quem a guardou ou se candidatou (`alerted`) e interessados avisados (`notified`). */
export type OportunidadeEditada = { opportunity: Opportunity; alerted: number; notified: number }

/** Guarda a edição. Se estiver ativa, avisa quem a guardou ou se candidatou e, se pedido, os estudantes interessados. */
export async function editarOportunidade(
  adminId: string,
  opportunityId: string,
  form: OportunidadeForm,
): Promise<OportunidadeEditada> {
  const db = await loadDb()
  requireRole(db, adminId, ['admin'])
  const opportunity = db.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity) throw new Error(t('erro.oportunidadeNaoEncontrada'))
  if (!form.type) throw new Error(t('erro.escolheTipoOportunidade'))
  const first = Object.values(validarOportunidade(form, opportunity.status === 'rascunho', opportunity.deadline))[0]
  // Tira o prefixo "Erro: " / "Error: " das mensagens do formulário.
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))

  const applyUrl = form.applyUrl.trim() || undefined
  opportunity.type = form.type
  opportunity.typeLabel = OPPORTUNITY_TYPE_LABELS[form.type]
  opportunity.entity = form.entity.trim()
  opportunity.title = form.title.trim()
  opportunity.summary = form.summary.trim()
  opportunity.deadline = form.deadline
  opportunity.audience = form.audience
  // O interesse escolhido passa a ser a primeira etiqueta, sem repetir.
  opportunity.tags = form.interest ? [form.interest, ...opportunity.tags.filter((tag) => tag !== form.interest)] : opportunity.tags
  if (applyUrl) opportunity.applyUrl = applyUrl
  else delete opportunity.applyUrl

  // Só há destinatários quando a oportunidade está ativa (rascunhos e arquivadas não avisam ninguém).
  const { seguidores, interessados } = destinatariosDaEdicao(db, opportunity, form)
  const link = { type: 'opportunity' as const, id: opportunity.id }
  for (const userId of [...seguidores, ...interessados]) {
    pushNotification(db, userId, `Oportunidade atualizada: ${opportunity.title} · ${opportunity.entity}`, 'oportunidade', 'Oportunidade', link)
  }
  const alerted = seguidores.size
  const notified = interessados.length

  saveDb(db)
  return { opportunity, alerted, notified }
}
