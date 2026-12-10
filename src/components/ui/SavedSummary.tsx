import { useId } from 'react'
import type { Alteracao, ResumoGravado } from '../../data/resumos'
import Badge from './Badge'
import './SavedSummary.css'

/** Com `changes` mostra só o que mudou (edição); sem eles mostra o resumo completo (criação). */
type SavedSummaryProps = {
  summary: ResumoGravado
  changes?: Alteracao[]
}

/** Conteúdo do modal de confirmação: estado e lista do que foi gravado ou alterado. */
function SavedSummary({ summary, changes }: SavedSummaryProps) {
  const headingId = useId()

  // Edição: mostra só os campos alterados, com o valor antigo riscado e o novo.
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
                  {/* `del` e `ins` têm significado próprio; o texto escondido diz "Antes" e "Agora" aos leitores de ecrã. */}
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
      {/* Criação: mostra o resumo completo do que foi gravado. */}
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
