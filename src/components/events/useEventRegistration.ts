import { useState } from 'react'
import { useToast } from '../../context/useToast'
import { inscrever } from '../../data/estudante'
import type { AcademicEvent, RegistrationStatus } from '../../types'

/** Resultado da inscrição, mostrado no diálogo de confirmação. */
export type RegistrationResult = {
  event: AcademicEvent
  status: RegistrationStatus
}

/**
 * Inscrição num evento a partir de qualquer ecrã: evita cliques duplos, mostra o diálogo e, ao fechar, um toast.
 */
export function useEventRegistration(userId: string | undefined) {
  const toast = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [result, setResult] = useState<RegistrationResult | null>(null)

  const register = async (event: AcademicEvent) => {
    // Ignora cliques repetidos enquanto uma inscrição está em curso.
    if (!userId || busyId) return
    setBusyId(event.id)
    try {
      const registration = await inscrever(userId, event.id)
      // Guarda o resultado para abrir o modal de confirmação (inscrito ou em lista de espera).
      setResult({ event, status: registration.status })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível concluir a inscrição.')
    } finally {
      setBusyId(null)
    }
  }

  const close = () => {
    // Ao fechar o modal, deixa também um toast com o resultado.
    if (result) {
      toast.success(
        result.status === 'lista-espera'
          ? `Ficaste em lista de espera para ${result.event.title}`
          : `Inscrição confirmada em ${result.event.title}`,
      )
    }
    setResult(null)
  }

  return { busyId, result, register, close }
}
