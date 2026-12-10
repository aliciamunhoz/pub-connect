import type { ReactNode } from 'react'
import { errorId, hintId } from './fieldProps'
import type { FieldBaseProps } from './fieldProps'
import './Field.css'

/** Props do invólucro de campo. */
type FieldProps = FieldBaseProps & {
  id: string
  required?: boolean
  className?: string
  children: ReactNode
}

/** Invólucro de um campo: rótulo, controlo, dica e erro, ligados por `aria-describedby`. */
function Field({ id, label, required, error, hint, className, children }: FieldProps) {
  const classes = ['field', error ? 'field--error' : null, className].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      {/* O asterisco marca os campos obrigatórios. */}
      <label className="field__label" htmlFor={id}>
        {label}
        {required && ' *'}
      </label>
      {children}
      {error ? (
        <p className="field__error" id={errorId(id)} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p className="field__hint" id={hintId(id)}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export default Field
