import type { InputHTMLAttributes, ReactNode } from 'react'
import './Choice.css'

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label?: ReactNode
}

function Checkbox({ label, className, ...rest }: CheckboxProps) {
  const classes = ['choice', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      <input type="checkbox" className="choice__input choice__input--checkbox" {...rest} />
      {label && <span className="choice__label">{label}</span>}
    </label>
  )
}

export default Checkbox
