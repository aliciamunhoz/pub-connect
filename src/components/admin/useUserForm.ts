import { useState } from 'react'
import { CAMPOS_UTILIZADOR, comPapel, validarUtilizador } from '../../data/formularioUtilizador'
import type { CampoUtilizador, UtilizadorForm } from '../../data/formularioUtilizador'
import type { AppData, Role } from '../../types'

/** Id do input de cada campo do formulário de utilizador. */
export const userFieldId = (field: CampoUtilizador) => `utilizador-${field}`

/**
 * Estado e validação do formulário de utilizador, partilhados entre criar e editar.
 * `check()` marca o formulário como submetido e foca o primeiro campo com erro.
 */
export function useUserForm(db: AppData, initial: () => UtilizadorForm, ignoreId?: string) {
  const [form, setForm] = useState<UtilizadorForm>(initial)
  const [touched, setTouched] = useState<Partial<Record<CampoUtilizador, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  // Os erros são recalculados a cada render, a partir do formulário atual.
  const errors = validarUtilizador(db, form, ignoreId)

  // Só mostra o erro de um campo depois de sair dele ou de tentar gravar.
  const shown = (field: CampoUtilizador) => (touched[field] || submitted ? errors[field] : undefined)

  const update = <K extends keyof UtilizadorForm>(key: K, value: UtilizadorForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const blur = (field: CampoUtilizador) => () => setTouched((current) => ({ ...current, [field]: true }))

  // Mudar o papel repõe as permissões por defeito desse papel.
  const setRole = (role: Role) => setForm((current) => comPapel(current, role))

  const check = () => {
    setSubmitted(true)
    const first = CAMPOS_UTILIZADOR.find((field) => errors[field])
    // Sem erros pode gravar; caso contrário, leva o foco ao primeiro campo com erro.
    if (!first) return true
    document.getElementById(userFieldId(first))?.focus()
    return false
  }

  return { form, errors, shown, update, blur, setRole, check }
}
