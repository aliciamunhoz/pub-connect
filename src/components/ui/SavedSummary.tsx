import { useId } from 'react'
import type { Alteracao, ResumoGravado } from '../../data/resumos'
import Badge from './Badge'
import './SavedSummary.css'

type SavedSummaryProps = {
  summary: ResumoGravado
  changes?: Alteracao[]
}

function SavedSummary({ summary, changes }: SavedSummaryProps) {
  const headingId = useId()

  if (changes) {
    return (
      <section className="saved-summary" aria-labelledby={headingId}>
        <div className="saved-summary__header">
          <h3 className="saved-summary__heading" id={headingId}>
            {changes.length === 0
              ? 'Nenhum campo foi alterado'
              : changes.length === 1
                ? '1 campo alterado'
                : `${changes.length} campos alterados`}
          </h3>
          {summary.status && <Badge tone={summary.status.tone}>{summary.status.label}</Badge>}
        </div>
        {changes.length > 0 && (
          <dl className="saved-summary__list">
            {changes.map((change) => (
              <div className="saved-summary__row" key={change.label}>
                <dt>{change.label}</dt>
                <dd className="saved-summary__change">
                  <del className="saved-summary__before">
                    <span className="sr-only">Antes: </span>
                    {change.before}
                  </del>
                  <span className="saved-summary__arrow" aria-hidden="true">
                    →
                  </span>
                  <ins className="saved-summary__after">
                    <span className="sr-only">Agora: </span>
                    {change.after}
                  </ins>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    )
  }

  return (
    <section className="saved-summary" aria-labelledby={headingId}>
      <div className="saved-summary__header">
        <h3 className="saved-summary__heading" id={headingId}>
          O que foi gravado
        </h3>
        {summary.status && <Badge tone={summary.status.tone}>{summary.status.label}</Badge>}
      </div>
      <dl className="saved-summary__list">
        {summary.rows.map((row) => (
          <div className="saved-summary__row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default SavedSummary
