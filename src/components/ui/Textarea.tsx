import { useId } from 'react'
import type { TextareaHTMLAttributes } from 'react'
import Field from './Field'
import { controlAria } from './fieldProps'
import type { FieldBaseProps } from './fieldProps'

/** Props da área de texto com rótulo, dica e erro. */
export type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'children'> & FieldBaseProps

/** Área de texto com rótulo, dica e mensagem de erro acessíveis. */
function Textarea({ label, error, hint, id, className, required, rows = 4, ...rest }: TextareaProps) {
  const autoId = useId()
  // Sem `id` usa um gerado pelo React, para o label ficar sempre ligado à área de texto.
  const fieldId = id ?? autoId

  return (
    <Field id={fieldId} label={label} required={required} error={error} hint={hint} className={className}>
      <textarea
        id={fieldId}
        rows={rows}
        className="field__control field__control--textarea"
        required={required}
        {...controlAria(fieldId, error, hint)}
        {...rest}
      />
    </Field>
  )
}

export default Textarea
