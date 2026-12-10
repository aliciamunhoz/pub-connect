import type { HTMLAttributes } from 'react'
import './Card.css'

/** `as` permite usar outra tag (ex.: `section`). */
export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article'
}

/** Caixa com fundo, borda e sombra do design system. */
function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  const classes = ['card', className].filter(Boolean).join(' ')
  // `Tag` é a tag escolhida em `as` (div por defeito), para manter a semântica certa.
  return <Tag className={classes} {...rest} />
}

export default Card
