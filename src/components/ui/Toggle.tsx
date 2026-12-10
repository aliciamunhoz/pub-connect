import type { InputHTMLAttributes, ReactNode } from 'react'
import './Toggle.css'

/** Props do interruptor. */
export type ToggleProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'> & {
  label: ReactNode
}

/** Interruptor ligado/desligado (checkbox com `role="switch"`). */
function Toggle({ label, className, ...rest }: ToggleProps) {
  const classes = ['toggle', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      {/* Checkbox nativo com papel de interruptor; o aspeto vem do `toggle__track`. */}
      <input type="checkbox" role="switch" className="toggle__input" {...rest} />
      <span className="toggle__track" aria-hidden="true" />
      <span className="toggle__label">{label}</span>
    </label>
  )
}

export default Toggle
