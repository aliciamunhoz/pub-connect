import { useId, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import './Tabs.css'

export type TabItem = {
  value: string
  label: string
  count?: number
}

export type TabsProps = {
  label: string
  items: TabItem[]
  value: string
  onChange: (value: string) => void
  children?: ReactNode
  className?: string
}

function Tabs({ label, items, value, onChange, children, className }: TabsProps) {
  const baseId = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const tabId = (itemValue: string) => `${baseId}-tab-${itemValue}`
  const panelId = `${baseId}-panel`

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = items.length - 1
    const targets: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }
    const next = targets[event.key]
    if (next === undefined) return
    event.preventDefault()
    onChange(items[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div className={['tabs', className].filter(Boolean).join(' ')}>
      <div className="tabs__list" role="tablist" aria-label={label}>
        {items.map((item, index) => {
          const selected = item.value === value
          return (
            <button
              key={item.value}
              ref={(node) => {
                refs.current[index] = node
              }}
              type="button"
              role="tab"
              id={tabId(item.value)}
              aria-selected={selected}
              aria-controls={children ? panelId : undefined}
              tabIndex={selected ? 0 : -1}
              className={['tabs__tab', selected ? 'tabs__tab--active' : null].filter(Boolean).join(' ')}
              onClick={() => onChange(item.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {item.label}
              {item.count !== undefined && ` (${item.count})`}
            </button>
          )
        })}
      </div>
      {children && (
        <div className="tabs__panel" role="tabpanel" id={panelId} aria-labelledby={tabId(value)}>
          {children}
        </div>
      )}
    </div>
  )
}

export default Tabs
