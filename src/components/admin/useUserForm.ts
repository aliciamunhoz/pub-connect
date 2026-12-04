import { useState } from 'react'
import { CAMPOS_UTILIZADOR, comPapel, validarUtilizador } from '../../data/formularioUtilizador'
import type { CampoUtilizador, UtilizadorForm } from '../../data/formularioUtilizador'
import type { AppData, Role } from '../../types'

export const userFieldId = (field: CampoUtilizador) => `utilizador-${field}`

export function useUserForm(db: AppData, initial: () => UtilizadorForm, ignoreId?: string) {
  const [form, setForm] = useState<UtilizadorForm>(initial)
  const [touched, setTouched] = useState<Partial<Record<CampoUtilizador, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const errors = validarUtilizador(db, form, ignoreId)

  const shown = (field: CampoUtilizador) => (touched[field] || submitted ? errors[field] : undefined)

  const update = <K extends keyof UtilizadorForm>(key: K, value: UtilizadorForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const blur = (field: CampoUtilizador) => () => setTouched((current) => ({ ...current, [field]: true }))

  const setRole = (role: Role) => setForm((current) => comPapel(current, role))

  const check = () => {
    setSubmitted(true)
    const first = CAMPOS_UTILIZADOR.find((field) => errors[field])
    if (!first) return true
    document.getElementById(userFieldId(first))?.focus()
    return false
  }

  return { form, errors, shown, update, blur, setRole, check }
}
