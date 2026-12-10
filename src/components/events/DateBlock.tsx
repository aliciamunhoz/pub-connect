import { dateParts } from '../../utils/format'
import './DateBlock.css'

/** `monthFirst` mostra o mês por cima do dia. */
export type DateBlockProps = {
  date: string
  monthFirst?: boolean
}

/** Bloco com o dia e o mês em destaque, usado nos cartões de evento. */
function DateBlock({ date, monthFirst = false }: DateBlockProps) {
  // Dia e mês abreviado; `monthFirst` troca a ordem (mês por cima).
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
