import type { InputHTMLAttributes, ReactNode } from 'react'
import './Choice.css'

/** Props da checkbox. */
export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label?: ReactNode
}

/** Checkbox com rótulo clicável. */
function Checkbox({ label, className, ...rest }: CheckboxProps) {
  const classes = ['choice', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      {/* O input fica dentro do label, para todo o texto ser clicável. */}
      <input type="checkbox" className="choice__input choice__input--checkbox" {...rest} />
      {label && <span className="choice__label">{label}</span>}
    </label>
  )
}

export default Checkbox
