import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import { membersLabel } from '../../data/grupos'
import { groupTypeLabel } from '../../i18n/labels'
import type { Group } from '../../types'
import './GroupCard.css'

/** `action` é um botão opcional (ex.: Aderir). */
export type GroupCardProps = {
  group: Group
  href?: string
  action?: ReactNode
}

/** Cartão de grupo: iniciais, nome, tipo, membros e ação. */
function GroupCard({ group, href, action }: GroupCardProps) {
  return (
    <Card as="article" className="group-card">
      <div className="group-card__head">
        <span className="group-card__avatar" aria-hidden="true">
          {group.initials}
        </span>
        <Chip tone="accent">{groupTypeLabel(group)}</Chip>
      </div>
      {/* Com `href` o nome é um link para o detalhe do grupo. */}
      <h2 className="group-card__title">
        {href ? <Link to={href}>{group.name}</Link> : group.name}
      </h2>
      {group.description && <p className="group-card__description">{group.description}</p>}
      <div className="group-card__footer">
        <span className="group-card__members">{membersLabel(group.membersCount)}</span>
        {action}
      </div>
    </Card>
  )
}

export default GroupCard
