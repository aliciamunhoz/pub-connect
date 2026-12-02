import { useId } from 'react'
import type { SelectHTMLAttributes } from 'react'
import Field from './Field'
import { controlAria } from './fieldProps'
import type { FieldBaseProps } from './fieldProps'

export type SelectOption = { value: string; label: string }

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> &
  FieldBaseProps & {
    options: SelectOption[]
    placeholder?: string
  }

function Select({ label, error, hint, id, className, required, options, placeholder, ...rest }: SelectProps) {
  const autoId = useId()
  const fieldId = id ?? autoId

  return (
    <Field id={fieldId} label={label} required={required} error={error} hint={hint} className={className}>
      <div className="field__select">
        <select id={fieldId} className="field__control" required={required} {...controlAria(fieldId, error, hint)} {...rest}>
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </Field>
  )
}

export default Select
