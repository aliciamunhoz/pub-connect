import './SegmentedControl.css'

/** Uma opção do controlo segmentado. */
export type SegmentOption<T extends string> = {
  value: T
  label: string
  lang?: string
}

/** Props do controlo segmentado. */
export type SegmentedControlProps<T extends string> = {
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  labelledBy?: string
  label?: string
  className?: string
}

/** Grupo de botões em que só um está ativo (ex.: lista/calendário, idioma). */
function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  labelledBy,
  label,
  className,
}: SegmentedControlProps<T>) {
  // Cada opção é um botão com `aria-pressed`; só uma fica ativa.
  const classes = ['segmented', className].filter(Boolean).join(' ')

  return (
    <div className={classes} role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          lang={option.lang}
          aria-pressed={value === option.value}
          className={['segmented__option', value === option.value ? 'segmented__option--active' : null]
            .filter(Boolean)
            .join(' ')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default SegmentedControl
