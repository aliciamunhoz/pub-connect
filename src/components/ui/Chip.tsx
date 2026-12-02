import type { MouseEventHandler, ReactNode } from 'react'
import './Chip.css'

export type ChipTone = 'neutral' | 'primary' | 'info' | 'accent' | 'success' | 'warning'

export type ChipProps = {
  children: ReactNode
  tone?: ChipTone
  active?: boolean
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string
}

function Chip({ children, tone = 'neutral', active = false, onClick, className }: ChipProps) {
  const classes = ['chip', active ? 'chip--active' : `chip--${tone}`, onClick ? 'chip--interactive' : null, className]
    .filter(Boolean)
    .join(' ')

  if (onClick) {
    return (
      <button type="button" className={classes} aria-pressed={active} onClick={onClick}>
        {children}
      </button>
    )
  }

  return <span className={classes}>{children}</span>
}

export default Chip
