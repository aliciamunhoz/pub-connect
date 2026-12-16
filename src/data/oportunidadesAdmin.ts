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

  let alerted = 0
  let notified = 0
  // Só avisa quando a oportunidade está ativa (rascunhos e arquivadas não).
  if (opportunity.status === 'ativa') {
    const link = { type: 'opportunity' as const, id: opportunity.id }
    // Quem a guardou ou se candidatou é sempre avisado, sem repetir pessoas.
    const recipients = new Set([...opportunity.savedBy, ...(opportunity.appliedBy ?? [])])
    for (const userId of recipients) {
      pushNotification(db, userId, `Oportunidade atualizada: ${opportunity.title} · ${opportunity.entity}`, 'oportunidade', 'Oportunidade', link)
    }
    alerted = recipients.size
    // Se pedido, avisa também os interessados que ainda não estavam a segui-la.
    if (form.notify && form.interest) {
      for (const user of db.users) {
        if (user.role !== 'estudante' || user.status !== 'ativo' || recipients.has(user.id)) continue
        if (!(user.interests ?? []).includes(form.interest)) continue
        pushNotification(db, user.id, `Oportunidade atualizada: ${opportunity.title} · ${opportunity.entity}`, 'oportunidade', 'Oportunidade', link)
        notified += 1
      }
    }
  }

  saveDb(db)
  return { opportunity, alerted, notified }
}
