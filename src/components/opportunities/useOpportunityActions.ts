import { useState } from 'react'
import { useToast } from '../../context/useToast'
import { alternarGuardada, candidatar } from '../../data/estudante'
import type { Opportunity } from '../../types'

export function useOpportunityActions(userId: string | undefined) {
  const toast = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [applying, setApplying] = useState<Opportunity | null>(null)

  const toggleSave = async (opportunity: Opportunity) => {
    if (!userId) return
    setBusyId(opportunity.id)
    try {
      const saved = await alternarGuardada(userId, opportunity.id)
      if (saved) toast.success(`“${opportunity.title}” guardada`)
      else toast.info(`“${opportunity.title}” removida das guardadas`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar a oportunidade.')
    } finally {
      setBusyId(null)
    }
  }

  const confirmApply = async () => {
    if (!userId || !applying) return
    const opportunity = applying
    setBusyId(opportunity.id)
    try {
      await candidatar(userId, opportunity.id)
      setApplying(null)
      toast.success('Candidatura enviada — recebes uma notificação quando houver resposta')
    } catch (err) {
      setApplying(null)
      toast.info(err instanceof Error ? err.message : 'Não foi possível enviar a candidatura.')
    } finally {
      setBusyId(null)
    }
  }

  return {
    busyId,
    applying,
    toggleSave,
    startApply: (opportunity: Opportunity) => setApplying(opportunity),
    cancelApply: () => setApplying(null),
    confirmApply,
  }
}
