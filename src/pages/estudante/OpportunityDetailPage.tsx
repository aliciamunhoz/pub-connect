import { Link, useParams } from 'react-router-dom'
import ApplyDialog from '../../components/opportunities/ApplyDialog'
import { useOpportunityActions } from '../../components/opportunities/useOpportunityActions'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { useSession } from '../../context/useSession'
import { deadlineLabel, isOpen, OPPORTUNITY_SHORT_LABEL, oportunidadeParaEstudante } from '../../data/oportunidades'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { rolePath } from '../../routeTable'
import { formatDate } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './OpportunityDetailPage.css'

/** Detalhe de uma oportunidade, com guardar e candidatar. */
function OpportunityDetailPage() {
  const { opportunityId = '' } = useParams()
  const { user } = useSession()
  const { db, error } = useDb()
  const actions = useOpportunityActions(user?.id)
  const opportunity = db ? oportunidadeParaEstudante(db, opportunityId) : null
  useDocumentTitle(opportunity?.title ?? (db ? 'Página não encontrada' : 'Detalhe da oportunidade'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="opportunity-detail__muted">Não foi possível carregar a oportunidade: {error}</p>
  if (!db || !user) return <p className="opportunity-detail__muted">A carregar…</p>
  if (!opportunity) return <NotFoundPage />

  const isSaved = opportunity.savedBy.includes(user.id)
  const applied = opportunity.appliedBy?.includes(user.id)
  const open = isOpen(opportunity)
  // Aviso de prazo próximo; `null` quando ainda falta muito.
  const urgency = deadlineLabel(opportunity)
  const { details } = opportunity
  // Linhas do resumo; as que não têm valor ficam de fora.
  const summary = [
    { label: 'Tipo', value: details.kind ?? opportunity.typeLabel },
    { label: 'Duração', value: details.duration },
    { label: 'Local', value: details.location },
    { label: 'Início', value: details.start },
    { label: 'Prazo', value: formatDate(opportunity.deadline) },
  ].filter((row): row is { label: string; value: string } => !!row.value)

  return (
    <div className="opportunity-detail">
      <nav className="opportunity-detail__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to={rolePath(user.role, 'oportunidades')}>Oportunidades</Link>
          </li>
          <li aria-current="page">{opportunity.title}</li>
        </ol>
      </nav>

      <header className="opportunity-detail__header">
        <div className="opportunity-detail__heading">
          <h1 className="opportunity-detail__title">
            {OPPORTUNITY_SHORT_LABEL[opportunity.type]} · {opportunity.title}
          </h1>
          <p className="opportunity-detail__muted">
            {opportunity.entity} · Candidaturas até {formatDate(opportunity.deadline)}
            {urgency && <strong className="opportunity-detail__urgency"> · {urgency}</strong>}
          </p>
        </div>
        <div className="opportunity-detail__actions">
          <Button
            variant="secondary"
            aria-pressed={isSaved}
            disabled={actions.busyId === opportunity.id}
            onClick={() => actions.toggleSave(opportunity)}
          >
            {isSaved ? 'Guardada' : 'Guardar'}
          </Button>
          {applied ? (
            <Badge tone="success">Candidatura enviada</Badge>
          ) : (
            <Button disabled={!open} onClick={() => actions.startApply(opportunity)}>
              Candidatar-me
            </Button>
          )}
        </div>
      </header>

      <div className="opportunity-detail__layout">
        <div className="opportunity-detail__main">
          <Card as="section" aria-labelledby="oportunidade-descricao">
            <h2 id="oportunidade-descricao" className="opportunity-detail__card-title">
              Descrição
            </h2>
            <p className="opportunity-detail__muted">
              {opportunity.summary || `Mais informação disponível junto de ${opportunity.entity}.`}
            </p>
          </Card>

          {opportunity.requirements.length > 0 && (
            <Card as="section" aria-labelledby="oportunidade-requisitos">
              <h2 id="oportunidade-requisitos" className="opportunity-detail__card-title">
                Requisitos
              </h2>
              <ul className="opportunity-detail__bullets">
                {opportunity.requirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Card>
          )}

          <Card as="section" aria-labelledby="oportunidade-candidatar">
            <h2 id="oportunidade-candidatar" className="opportunity-detail__card-title">
              Como candidatar
            </h2>
            {opportunity.howToApply.length > 0 ? (
              <ol className="opportunity-detail__steps">
                {opportunity.howToApply.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            ) : (
              <p className="opportunity-detail__muted">
                Clica em “Candidatar-me” e segue as instruções de {opportunity.entity}.
              </p>
            )}
          </Card>
        </div>

        <Card as="section" className="opportunity-detail__summary" aria-labelledby="oportunidade-resumo">
          <h2 id="oportunidade-resumo" className="opportunity-detail__card-title">
            Resumo
          </h2>
          <dl className="opportunity-detail__list">
            {summary.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <ApplyDialog
        opportunity={actions.applying}
        busy={!!actions.applying && actions.busyId === actions.applying.id}
        onCancel={actions.cancelApply}
        onConfirm={actions.confirmApply}
      />
    </div>
  )
}

export default OpportunityDetailPage
