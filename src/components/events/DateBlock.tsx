import { dateParts } from '../../utils/format'
import './DateBlock.css'

export type DateBlockProps = {
  date: string
  monthFirst?: boolean
}

function DateBlock({ date, monthFirst = false }: DateBlockProps) {
  const parts = dateParts(date)
  const day = <span className="date-block__day">{parts.day}</span>
  const month = <span className="date-block__month">{parts.month}</span>

  return (
    <span className="date-block" aria-hidden="true">
      {monthFirst ? month : day}
      {monthFirst ? day : month}
    </span>
  )
}

export default DateBlock
