import type { HTMLAttributes } from 'react'
import './Badge.css'

export type BadgeTone = 'success' | 'warning' | 'danger' | 'accent' | 'info'

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone: BadgeTone
}

function Badge({ tone, className, ...rest }: BadgeProps) {
  const classes = ['badge', `badge--${tone}`, className].filter(Boolean).join(' ')
  return <span className={classes} {...rest} />
}

export default Badge
