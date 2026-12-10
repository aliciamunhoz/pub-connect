import type { HTMLAttributes } from 'react'
import './Badge.css'

/** Cores disponíveis para badges de estado. */
export type BadgeTone = 'success' | 'warning' | 'danger' | 'accent' | 'info'

/** Props do badge. */
export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone: BadgeTone
}

/** Etiqueta pequena de estado (ex.: Publicado, Pendente). */
function Badge({ tone, className, ...rest }: BadgeProps) {
  // Junta as classes BEM com as classes extra recebidas, ignorando as vazias.
  const classes = ['badge', `badge--${tone}`, className].filter(Boolean).join(' ')
  // Os restantes atributos (ex.: `aria-label`) passam diretamente para o `<span>`.
  return <span className={classes} {...rest} />
}

export default Badge
