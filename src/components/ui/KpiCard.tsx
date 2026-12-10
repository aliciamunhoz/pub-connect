import type { ReactNode } from 'react'
import Card from './Card'
import './KpiCard.css'

/** Props do indicador. */
export type KpiCardProps = {
  label: string
  value: ReactNode
  note?: ReactNode
  className?: string
}

/** Cartão de indicador dos painéis: rótulo, valor e nota. */
function KpiCard({ label, value, note, className }: KpiCardProps) {
  const classes = ['kpi-card', className].filter(Boolean).join(' ')

  return (
    <Card as="article" className={classes}>
      {/* Rótulo, valor em destaque e nota opcional. */}
      <p className="kpi-card__label">{label}</p>
      <p className="kpi-card__value">{value}</p>
      {note && <p className="kpi-card__note">{note}</p>}
    </Card>
  )
}

export default KpiCard
