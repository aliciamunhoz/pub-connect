import type { InputHTMLAttributes, ReactNode } from 'react'
import './Choice.css'

/** Props do botão de opção. */
export type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode
}

/** Botão de opção com rótulo clicável. */
function Radio({ label, className, ...rest }: RadioProps) {
  const classes = ['choice', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      {/* O input fica dentro do label, para todo o texto ser clicável. */}
      <input type="radio" className="choice__input choice__input--radio" {...rest} />
      <span className="choice__label">{label}</span>
    </label>
  )
}

export default Radio
