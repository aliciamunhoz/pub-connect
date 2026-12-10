import { Search } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'
import './SearchField.css'

/** Props do campo de pesquisa. */
export type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'value'> & {
  label: string
  value: string
  onValueChange: (value: string) => void
}

/** Campo de pesquisa com ícone. O rótulo fica escondido visualmente mas é lido pelos leitores de ecrã. */
function SearchField({ label, value, onValueChange, className, ...rest }: SearchFieldProps) {
  const classes = ['search-field', className].filter(Boolean).join(' ')

  return (
    <label className={classes}>
      <span className="search-field__label">{label}</span>
      {/* Ícone decorativo, escondido dos leitores de ecrã. */}
      <Search className="search-field__icon" size={18} strokeWidth={2} aria-hidden="true" />
      {/* `type="search"` dá o botão de limpar nativo em alguns browsers. */}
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
