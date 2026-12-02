import type { ReactNode } from 'react'
import Card from './Card'
import './KpiCard.css'

export type KpiCardProps = {
  label: string
  value: ReactNode
  note?: ReactNode
  className?: string
}

function KpiCard({ label, value, note, className }: KpiCardProps) {
  const classes = ['kpi-card', className].filter(Boolean).join(' ')

  return (
    <Card as="article" className={classes}>
      <p className="kpi-card__label">{label}</p>
      <p className="kpi-card__value">{value}</p>
      {note && <p className="kpi-card__note">{note}</p>}
    </Card>
  )
}

export default KpiCard
