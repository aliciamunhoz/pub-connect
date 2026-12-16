import { Link, useParams } from 'react-router-dom'
import ApplyDialog from '../../components/opportunities/ApplyDialog'
import { useOpportunityActions } from '../../components/opportunities/useOpportunityActions'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { deadlineLabel, isOpen, OPPORTUNITY_SHORT_LABEL, oportunidadeParaEstudante } from '../../data/oportunidades'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { rolePath } from '../../routeTable'
import { formatDate } from '../../utils/format'
import { opportunityTypeLabel } from '../../i18n/labels'
import NotFoundPage from '../NotFoundPage'
import './OpportunityDetailPage.css'

/** Detalhe de uma oportunidade, com guardar e candidatar. */
function OpportunityDetailPage() {
  const { opportunityId = '' } = useParams()
  const { user } = useSession()
  const { t } = useLanguage()
  const { db, error } = useDb()
  const actions = useOpportunityActions(user?.id)
  const opportunity = db ? oportunidadeParaEstudante(db, opportunityId) : null
  useDocumentTitle(
    opportunity?.title ?? (db ? t('detalheEvento.naoEncontrada') : t('oportunidades.detalheTitulo')),
  )

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="opportunity-detail__muted">{t('oportunidades.erroCarregarUma', { error })}</p>
  if (!db || !user) return <p className="opportunity-detail__muted">{t('comum.aCarregar')}</p>
  if (!opportunity) return <NotFoundPage />

  const isSaved = opportunity.savedBy.includes(user.id)
  const applied = opportunity.appliedBy?.includes(user.id)
  const open = isOpen(opportunity)
  // Aviso de prazo próximo; `null` quando ainda falta muito.
  const urgency = deadlineLabel(opportunity)
  const { details } = opportunity
  // Linhas do resumo; as que não têm valor ficam de fora.
  const summary = [
    // O `kind` é texto livre escrito pelo admin; sem ele, usa o tipo traduzido.
    { label: t('oportunidades.tipo'), value: details.kind ?? opportunityTypeLabel(opportunity) },
    { label: t('oportunidades.duracao'), value: details.duration },
    { label: t('oportunidades.local'), value: details.location },
    { label: t('oportunidades.inicio'), value: details.start },
    { label: t('oportunidades.prazo'), value: formatDate(opportunity.deadline) },
  ].filter((row): row is { label: string; value: string } => !!row.value)

  return (
    <div className="opportunity-detail">
      <nav className="opportunity-detail__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to={rolePath(user.role, 'oportunidades')}>{t('menu.oportunidades')}</Link>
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
            {t('oportunidades.candidaturasAte', { entity: opportunity.entity, date: formatDate(opportunity.deadline) })}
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
            {isSaved ? t('oportunidades.guardada') : t('oportunidades.guardar')}
          </Button>
          {applied ? (
            <Badge tone="success">{t('oportunidades.candidaturaEnviada')}</Badge>
          ) : (
            <Button disabled={!open} onClick={() => actions.startApply(opportunity)}>
              {t('oportunidades.candidatarMe')}
            </Button>
          )}
        </div>
      </header>

      <div className="opportunity-detail__layout">
        <div className="opportunity-detail__main">
          <Card as="section" aria-labelledby="oportunidade-descricao">
            <h2 id="oportunidade-descricao" className="opportunity-detail__card-title">
              {t('oportunidades.descricao')}
            </h2>
            <p className="opportunity-detail__muted">
              {opportunity.summary || t('oportunidades.maisInfo', { entity: opportunity.entity })}
            </p>
          </Card>

          {opportunity.requirements.length > 0 && (
            <Card as="section" aria-labelledby="oportunidade-requisitos">
              <h2 id="oportunidade-requisitos" className="opportunity-detail__card-title">
                {t('oportunidades.requisitos')}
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
              {t('oportunidades.comoCandidatar')}
            </h2>
            {opportunity.howToApply.length > 0 ? (
              <ol className="opportunity-detail__steps">
                {opportunity.howToApply.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            ) : (
              <p className="opportunity-detail__muted">{t('oportunidades.instrucoes', { entity: opportunity.entity })}</p>
            )}
          </Card>
        </div>

        <Card as="section" className="opportunity-detail__summary" aria-labelledby="oportunidade-resumo">
          <h2 id="oportunidade-resumo" className="opportunity-detail__card-title">
            {t('oportunidades.resumo')}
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
