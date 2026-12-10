import { useId } from 'react'
import type { SelectHTMLAttributes } from 'react'
import Field from './Field'
import { controlAria } from './fieldProps'
import type { FieldBaseProps } from './fieldProps'

/** Opção do select. */
export type SelectOption = { value: string; label: string }

/** Props do select com rótulo, dica e erro. */
export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> &
  FieldBaseProps & {
    options: SelectOption[]
    placeholder?: string
  }

/** Select com rótulo, dica e mensagem de erro acessíveis. */
function Select({ label, error, hint, id, className, required, options, placeholder, ...rest }: SelectProps) {
  const autoId = useId()
  // Sem `id` usa um gerado pelo React, para o label ficar sempre ligado ao select.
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
