import type { ReactNode } from 'react'

/** Props comuns aos campos de formulário. */
export type FieldBaseProps = {
  label: ReactNode
  error?: string
  hint?: ReactNode
}

/** Id da mensagem de erro de um campo. */
export function errorId(id: string) {
  return `${id}-error`
}

/** Id da dica de um campo. */
export function hintId(id: string) {
  return `${id}-hint`
}

/** Atributos ARIA que ligam o controlo à dica e ao erro. */
export function controlAria(id: string, error?: string, hint?: ReactNode) {
  // O erro tem prioridade sobre a dica: só um deles é anunciado.
  const describedBy = error ? errorId(id) : hint ? hintId(id) : undefined
  // `undefined` remove o atributo em vez de escrever `aria-invalid="false"`.
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }
}
