import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'
import Field from './Field'
import { controlAria } from './fieldProps'
import type { FieldBaseProps } from './fieldProps'

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'children'> & FieldBaseProps

function Input({ label, error, hint, id, className, required, type = 'text', ...rest }: InputProps) {
  const autoId = useId()
  const fieldId = id ?? autoId

  return (
    <Field id={fieldId} label={label} required={required} error={error} hint={hint} className={className}>
      <input
        id={fieldId}
        type={type}
        className="field__control"
        required={required}
        {...controlAria(fieldId, error, hint)}
        {...rest}
      />
    </Field>
  )
}

export default Input
