import { useState } from 'react'
import { useToast } from '../../context/useToast'
import { inscrever } from '../../data/estudante'
import type { AcademicEvent, RegistrationStatus } from '../../types'

export type RegistrationResult = {
  event: AcademicEvent
  status: RegistrationStatus
}

export function useEventRegistration(userId: string | undefined) {
  const toast = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [result, setResult] = useState<RegistrationResult | null>(null)

  const register = async (event: AcademicEvent) => {
    if (!userId || busyId) return
    setBusyId(event.id)
    try {
      const registration = await inscrever(userId, event.id)
      setResult({ event, status: registration.status })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível concluir a inscrição.')
    } finally {
      setBusyId(null)
    }
  }

  const close = () => {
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
