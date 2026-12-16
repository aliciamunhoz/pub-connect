import { Briefcase } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import ApplyDialog from '../../components/opportunities/ApplyDialog'
import { useOpportunityActions } from '../../components/opportunities/useOpportunityActions'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import {
  deadlineLabel,
  filtrarOportunidades,
  guardadasPor,
  isOpportunityFilter,
  OPPORTUNITY_FILTERS,
  OPPORTUNITY_SHORT_LABEL,
  OPPORTUNITY_TYPE_TONE,
  oportunidadesVisiveis,
  recomendadasPara,
} from '../../data/oportunidades'
import type { OpportunityFilter } from '../../data/oportunidades'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { interestLabel, opportunityTypeLabel } from '../../i18n/labels'
import { linkTargetPath } from '../../routeTable'
import { formatDate } from '../../utils/format'
import './OpportunitiesPage.css'

/** Centro de Oportunidades: recomendadas, guardadas e todas, com pesquisa e filtros. */
function OpportunitiesPage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('menu.oportunidades'))
  const { user } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const actions = useOpportunityActions(user?.id)

  // Filtros vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const type: OpportunityFilter = isOpportunityFilter(typeParam) ? typeParam : 'todas'
  const query = params.get('q') ?? ''

  const updateParams = (next: { tipo?: OpportunityFilter; q?: string }) => {
    const merged = new URLSearchParams(params)
    const nextType = next.tipo ?? type
    const nextQuery = next.q ?? query
    // Valores por defeito saem do URL; os filtros substituem a entrada do histórico em vez de criar uma nova.
    if (nextType === 'todas') merged.delete('tipo')
    else merged.set('tipo', nextType)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="opportunities__muted">{t('oportunidades.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="opportunities__muted">{t('comum.aCarregar')}</p>

  // O link depende do perfil (o organizador também usa esta página).
  const opportunityHref = (id: string) => linkTargetPath(user.role, { type: 'opportunity', id })
  const all = oportunidadesVisiveis(db)
  const items = filtrarOportunidades(all, type, query)
  const saved = guardadasPor(all, user.id)
  // Recomendadas pelos interesses do utilizador.
  const recommended = recomendadasPara(all, user)
  const activeFilter = OPPORTUNITY_FILTERS.find((item) => item.value === type)

  return (
    <div className="opportunities">
      <header className="opportunities__header">
        <h1 className="opportunities__title">{t('oportunidades.titulo')}</h1>
        <p className="opportunities__muted">{t('oportunidades.subtitulo')}</p>
      </header>

      <div className="opportunities__filters">
        <SearchField
          className="opportunities__search"
          label={t('oportunidades.pesquisar')}
          placeholder={t('oportunidades.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="opportunities__chips" role="group" aria-label={t('oportunidades.filtrarTipo')}>
          {OPPORTUNITY_FILTERS.map((filter) => (
            <Chip key={filter.value} active={type === filter.value} onClick={() => updateParams({ tipo: filter.value })}>
              {filter.label}
            </Chip>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status">
        {tc(items.length, 'oportunidades.encontradas.um', 'oportunidades.encontradas.varios')}
      </p>

      <div className="opportunities__layout">
        {items.length === 0 ? (
          <div className="opportunities__empty-state">
            <p className="opportunities__muted">
              {query
                ? type !== 'todas'
                  ? t('oportunidades.semResultadosEm', { query, type: activeFilter?.label ?? '' })
                  : t('oportunidades.semResultados', { query })
                : t('oportunidades.semAbertas', { type: activeFilter?.label.toLowerCase() ?? '' })}
            </p>
            <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
              {t('agenda.limparFiltros')}
            </Button>
          </div>
        ) : (
          <ul className="opportunities__list">
            {items.map((item) => {
              const isSaved = item.savedBy.includes(user.id)
              const applied = item.appliedBy?.includes(user.id)
              return (
                <li key={item.id}>
                  <Card as="article" className="opportunity-card">
                    <span className="opportunity-card__icon" aria-hidden="true">
                      <Briefcase size={24} strokeWidth={2} />
                    </span>
                    <div className="opportunity-card__body">
                      <Chip tone={OPPORTUNITY_TYPE_TONE[item.type]} className="opportunity-card__type">
                        {opportunityTypeLabel(item)}
                      </Chip>
                      <h2 className="opportunity-card__title">
                        <Link to={opportunityHref(item.id)}>{item.title}</Link>
                      </h2>
                      <p className="opportunity-card__meta">
                        {t('oportunidades.candidaturasAte', { entity: item.entity, date: formatDate(item.deadline) })}
                      </p>
                    </div>
                    <div className="opportunity-card__actions">
                      {applied && <Badge tone="success">{t('oportunidades.candidaturaEnviada')}</Badge>}
                      <Button
                        variant="link"
                        size="sm"
                        aria-pressed={isSaved}
                        aria-label={t(isSaved ? 'oportunidades.removerItem' : 'oportunidades.guardarItem', { title: item.title })}
                        disabled={actions.busyId === item.id}
                        onClick={() => actions.toggleSave(item)}
                      >
                        {isSaved ? t('oportunidades.guardada') : t('oportunidades.guardar')}
                      </Button>
                      <Link
                        to={opportunityHref(item.id)}
                        className="btn btn--secondary btn--sm"
                        aria-label={t('comum.verDetalhesDe', { title: item.title })}
                      >
                        {t('comum.verDetalhes')}
                      </Link>
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        )}

        <aside className="opportunities__aside">
          <Card as="section" aria-labelledby="oportunidades-recomendadas">
            <h2 id="oportunidades-recomendadas" className="opportunities__card-title">
              {t('oportunidades.recomendadas')}
            </h2>
            {recommended.items.length === 0 ? (
              <p className="opportunities__small">{t('oportunidades.semRecomendacoes')}</p>
            ) : (
              <>
                <p className="opportunities__small">
                  {t('oportunidades.comBase', { list: recommended.interests.map(interestLabel).join(', ') })}
                </p>
                <ul className="opportunities__side-list">
                  {recommended.items.map((item) => (
                    <li key={item.id}>
                      <Link to={opportunityHref(item.id)} className="opportunities__side-title">
                        {OPPORTUNITY_SHORT_LABEL[item.type]} · {item.title}
                      </Link>
                      <span className="opportunities__side-meta">{item.entity}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card as="section" aria-labelledby="oportunidades-guardadas">
            <h2 id="oportunidades-guardadas" className="opportunities__card-title">
              {t('oportunidades.guardadas', { count: saved.length })}
            </h2>
            {saved.length === 0 ? (
              <p className="opportunities__small">{t('oportunidades.semGuardadas')}</p>
            ) : (
              <ul className="opportunities__side-list">
                {saved.map((item) => (
                  <li key={item.id}>
                    <Link to={opportunityHref(item.id)} className="opportunities__side-title">
                      {item.title}
                    </Link>
                    <span className="opportunities__side-meta">{deadlineLabel(item) ?? item.entity}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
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

export default OpportunitiesPage
