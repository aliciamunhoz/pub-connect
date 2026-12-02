import type { ReactNode } from 'react'

export type FieldBaseProps = {
  label: ReactNode
  error?: string
  hint?: ReactNode
}

export function errorId(id: string) {
  return `${id}-error`
}

export function hintId(id: string) {
  return `${id}-hint`
}

export function controlAria(id: string, error?: string, hint?: ReactNode) {
  const describedBy = error ? errorId(id) : hint ? hintId(id) : undefined
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }
}
