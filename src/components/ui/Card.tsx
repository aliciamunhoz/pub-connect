import type { HTMLAttributes } from 'react'
import './Card.css'

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article'
}

function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  const classes = ['card', className].filter(Boolean).join(' ')
  return <Tag className={classes} {...rest} />
}

export default Card
