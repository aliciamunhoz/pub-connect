import type { InputHTMLAttributes, ReactNode } from 'react'
import './Choice.css'

export type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode
}

function Radio({ label, className, ...rest }: RadioProps) {
  const classes = ['choice', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      <input type="radio" className="choice__input choice__input--radio" {...rest} />
      <span className="choice__label">{label}</span>
    </label>
  )
}

export default Radio
