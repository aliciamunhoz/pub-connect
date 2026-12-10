import type { MouseEventHandler, ReactNode } from 'react'
import './Chip.css'

/** Cores disponíveis para chips. */
export type ChipTone = 'neutral' | 'primary' | 'info' | 'accent' | 'success' | 'warning'

/** Com `onClick` o chip é um botão (filtro); sem ele é só texto. */
export type ChipProps = {
  children: ReactNode
  tone?: ChipTone
  active?: boolean
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string
}

/** Chip para filtros e etiquetas. `active` marca o filtro escolhido. */
function Chip({ children, tone = 'neutral', active = false, onClick, className }: ChipProps) {
  // Ativo usa a cor de seleção; caso contrário, a cor do tom.
  const classes = ['chip', active ? 'chip--active' : `chip--${tone}`, onClick ? 'chip--interactive' : null, className]
    .filter(Boolean)
    .join(' ')

  // Com ação é um botão (filtro) e anuncia se está ativo com `aria-pressed`.
  if (onClick) {
    return (
      <button type="button" className={classes} aria-pressed={active} onClick={onClick}>
        {children}
      </button>
    )
  }

  // Sem ação é só uma etiqueta.
  return <span className={classes}>{children}</span>
}

export default Chip
