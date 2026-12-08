import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, Opportunity, OpportunityStatus } from '../types'
import { toTime } from '../utils/format'
import { loadDb, saveDb } from './store'
import { validarOportunidade } from './formularioOportunidade'
import type { OportunidadeForm } from './formularioOportunidade'
import { OPPORTUNITY_TYPE_LABELS, now, pushNotification, requireRole } from './utils'

export const OPPORTUNITY_STATUS: Record<OpportunityStatus, { label: string; tone: BadgeTone }> = {
  ativa: { label: 'Ativa', tone: 'success' },
  rascunho: { label: 'Rascunho', tone: 'warning' },
  arquivada: { label: 'Arquivada', tone: 'danger' },
}

export function oportunidadesDoAdmin(db: AppData): Opportunity[] {
  const current = db.opportunities.filter((item) => item.status !== 'arquivada')
  const archived = db.opportunities.filter((item) => item.status === 'arquivada')
  return [
    ...current.sort((a, b) => toTime(a.deadline) - toTime(b.deadline)),
    ...archived.sort((a, b) => toTime(b.deadline) - toTime(a.deadline)),
  ]
}

export function adminOpportunityPath(opportunityId: string): string {
  return `/admin/oportunidades/${encodeURIComponent(opportunityId)}/editar`
}

export async function alterarEstadoOportunidade(
  adminId: string,
  opportunityId: string,
  status: Extract<OpportunityStatus, 'ativa' | 'arquivada'>,
): Promise<Opportunity> {
  const db = await loadDb()
  requireRole(db, adminId, ['admin'])
  const opportunity = db.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity) throw new Error('Oportunidade não encontrada.')
  if (status === 'arquivada' && opportunity.status === 'arquivada') throw new Error('Esta oportunidade já está arquivada.')
  if (status === 'ativa') {
    if (opportunity.status !== 'arquivada') throw new Error('Esta oportunidade não está arquivada.')
    if (opportunity.deadline < now().slice(0, 10)) throw new Error('O prazo já terminou. Edita a oportunidade para o atualizar.')
  }
  opportunity.status = status
  saveDb(db)
  return opportunity
}

export type OportunidadeEditada = { opportunity: Opportunity; alerted: number; notified: number }

export async function editarOportunidade(
  adminId: string,
  opportunityId: string,
  form: OportunidadeForm,
): Promise<OportunidadeEditada> {
  const db = await loadDb()
  requireRole(db, adminId, ['admin'])
  const opportunity = db.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity) throw new Error('Oportunidade não encontrada.')
  if (!form.type) throw new Error('Escolhe o tipo de oportunidade.')
  const first = Object.values(validarOportunidade(form, opportunity.status === 'rascunho', opportunity.deadline))[0]
  if (first) throw new Error(first.replace(/^Erro: /, ''))

  const applyUrl = form.applyUrl.trim() || undefined
  opportunity.type = form.type
  opportunity.typeLabel = OPPORTUNITY_TYPE_LABELS[form.type]
  opportunity.entity = form.entity.trim()
  opportunity.title = form.title.trim()
  opportunity.summary = form.summary.trim()
  opportunity.deadline = form.deadline
  opportunity.audience = form.audience
  opportunity.tags = form.interest ? [form.interest, ...opportunity.tags.filter((tag) => tag !== form.interest)] : opportunity.tags
  if (applyUrl) opportunity.applyUrl = applyUrl
  else delete opportunity.applyUrl

  let alerted = 0
  let notified = 0
  if (opportunity.status === 'ativa') {
    const link = { type: 'opportunity' as const, id: opportunity.id }
    const recipients = new Set([...opportunity.savedBy, ...(opportunity.appliedBy ?? [])])
    for (const userId of recipients) {
      pushNotification(db, userId, `Oportunidade atualizada: ${opportunity.title} · ${opportunity.entity}`, 'oportunidade', 'Oportunidade', link)
    }
    alerted = recipients.size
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
