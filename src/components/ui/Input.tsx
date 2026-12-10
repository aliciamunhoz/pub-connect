import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'
import Field from './Field'
import { controlAria } from './fieldProps'
import type { FieldBaseProps } from './fieldProps'

/** Props do input com rótulo, dica e erro. */
export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'children'> & FieldBaseProps

/** Campo de texto com rótulo, dica e mensagem de erro acessíveis. */
function Input({ label, error, hint, id, className, required, type = 'text', ...rest }: InputProps) {
  const autoId = useId()
  // Sem `id` usa um gerado pelo React, para o label ficar sempre ligado ao input.
  const fieldId = id ?? autoId

  return (
    <Field id={fieldId} label={label} required={required} error={error} hint={hint} className={className}>
      {/* `controlAria` liga o input à dica ou ao erro para os leitores de ecrã. */}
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
