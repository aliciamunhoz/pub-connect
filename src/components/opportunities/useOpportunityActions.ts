import { useState } from 'react'
import { useToast } from '../../context/useToast'
import { alternarGuardada, candidatar } from '../../data/estudante'
import type { Opportunity } from '../../types'

/** Guardar e candidatar a oportunidades a partir de qualquer ecrã, com toasts e diálogo de confirmação. */
export function useOpportunityActions(userId: string | undefined) {
  const toast = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [applying, setApplying] = useState<Opportunity | null>(null)

  const toggleSave = async (opportunity: Opportunity) => {
    if (!userId) return
    // Desativa os botões desta oportunidade enquanto a gravação decorre.
    setBusyId(opportunity.id)
    try {
      const saved = await alternarGuardada(userId, opportunity.id)
      // A ação devolve o novo estado, para o toast dizer se foi guardada ou removida.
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
    // Guarda a oportunidade antes de fechar o modal, que limpa `applying`.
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
