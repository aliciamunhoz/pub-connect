import type { ButtonHTMLAttributes } from 'react'
import './Button.css'

/** Estilos de botão do design system. */
export type ButtonVariant = 'primary' | 'secondary' | 'link' | 'danger'

/** Tamanhos de botão. */
export type ButtonSize = 'md' | 'sm'

/** Props do botão; aceita todos os atributos de `<button>`. */
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

/** Botão do design system. Por defeito é `type="button"`, para não submeter formulários sem querer. */
function Button({ variant = 'primary', size = 'md', type = 'button', className, ...rest }: ButtonProps) {
  // A variante e o tamanho viram modificadores BEM (`btn--primary`, `btn--sm`).
  const classes = ['btn', `btn--${variant}`, `btn--${size}`, className].filter(Boolean).join(' ')
  // `type` vem primeiro para poder ser substituído por `type="submit"` nos formulários.
  return <button type={type} className={classes} {...rest} />
}

export default Button
