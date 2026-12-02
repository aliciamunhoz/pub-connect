import { Search } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'
import './SearchField.css'

export type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'value'> & {
  label: string
  value: string
  onValueChange: (value: string) => void
}

function SearchField({ label, value, onValueChange, className, ...rest }: SearchFieldProps) {
  const classes = ['search-field', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      <span className="search-field__label">{label}</span>
      <Search className="search-field__icon" size={18} strokeWidth={2} aria-hidden="true" />
      <input
        type="search"
        className="search-field__input"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        {...rest}
      />
    </label>
  )
}

export default SearchField
