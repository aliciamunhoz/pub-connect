import type { BadgeTone } from '../components/ui/Badge'
import type { AppData, Opportunity, OpportunityStatus } from '../types'
import { toTime } from '../utils/format'
import { loadDb, saveDb } from './store'
import { now, requireRole } from './utils'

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
