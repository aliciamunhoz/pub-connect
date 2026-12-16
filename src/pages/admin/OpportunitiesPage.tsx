import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { OPPORTUNITY_FILTERS, OPPORTUNITY_TYPE_TONE, filtrarOportunidades, isOpportunityFilter } from '../../data/oportunidades'
import type { OpportunityFilter } from '../../data/oportunidades'
import {
  OPPORTUNITY_STATUS,
  adminOpportunityPath,
  alterarEstadoOportunidade,
  oportunidadesDoAdmin,
} from '../../data/oportunidadesAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { opportunityTypeLabel } from '../../i18n/labels'
import type { Opportunity } from '../../types'
import { formatDate, formatNumber } from '../../utils/format'
import './EventsPage.css'

/** Lista de oportunidades do administrador, com arquivo e reativação. */
function AdminOpportunitiesPage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('menu.oportunidades'))
  const { user } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)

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
  if (error) return <p className="admin-events__muted">{t('oportunidades.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="admin-events__muted">{t('comum.aCarregar')}</p>

  // Atuais primeiro (por prazo), arquivadas no fim.
  const rows = filtrarOportunidades(oportunidadesDoAdmin(db), type, query)

  const changeStatus = async (item: Opportunity, status: 'ativa' | 'arquivada') => {
    setBusy(item.id)
    try {
      await alterarEstadoOportunidade(user.id, item.id, status)
      toast.success(
        t(status === 'arquivada' ? 'adminOportunidades.arquivadaToast' : 'adminOportunidades.reativadaToast', {
          title: item.title,
        }),
      )
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('adminOportunidades.erroAlterar'))
    } finally {
      setBusy(null)
    }
  }

  const columns: TableColumn<Opportunity>[] = [
    {
      key: 'tipo',
      header: t('oportunidades.tipo'),
      render: (item) => <Chip tone={OPPORTUNITY_TYPE_TONE[item.type]}>{opportunityTypeLabel(item)}</Chip>,
    },
    { key: 'titulo', header: t('adminOportunidades.colTitulo'), emphasis: true, render: (item) => item.title },
    { key: 'entidade', header: t('adminOportunidades.colEntidade'), render: (item) => item.entity },
    { key: 'prazo', header: t('oportunidades.prazo'), render: (item) => formatDate(item.deadline) },
    { key: 'interessados', header: t('adminOportunidades.colInteressados'), render: (item) => formatNumber(item.interested) },
    {
      key: 'estado',
      header: t('adminOportunidades.colEstado'),
      render: (item) => <Badge tone={OPPORTUNITY_STATUS[item.status].tone}>{OPPORTUNITY_STATUS[item.status].label}</Badge>,
    },
  ]

  const renderActions = (item: Opportunity) => (
    <>
      <Link to={adminOpportunityPath(item.id)} className="admin-events__link" aria-label={t('adminOportunidades.editarItem', { title: item.title })}>
        {t('adminOportunidades.editar')}
      </Link>
      <Button
        variant="link"
        size="sm"
        className="admin-events__link"
        disabled={busy !== null}
        aria-label={t(item.status === 'arquivada' ? 'adminOportunidades.reativarItem' : 'adminOportunidades.arquivarItem', {
          title: item.title,
        })}
        onClick={() => changeStatus(item, item.status === 'arquivada' ? 'ativa' : 'arquivada')}
      >
        {item.status === 'arquivada' ? t('adminOportunidades.reativar') : t('adminOportunidades.arquivar')}
      </Button>
    </>
  )

  const activeFilter = OPPORTUNITY_FILTERS.find((item) => item.value === type)
  const emptyMessage = query
    ? t('adminOportunidades.semResultados', { query })
    : type === 'todas'
      ? t('adminOportunidades.listaVazia')
      : t('adminOportunidades.listaVaziaTipo', { type: activeFilter?.label.toLowerCase() ?? '' })

  return (
    <div className="admin-events">
      <header className="admin-events__header">
        <div className="admin-events__heading">
          <h1 className="admin-events__heading-title">{t('oportunidades.titulo')}</h1>
          <p className="admin-events__muted">{t('adminOportunidades.subtitulo')}</p>
        </div>
        <Link to="/admin/oportunidades/nova" className="btn btn--primary btn--md">
          {t('adminOportunidades.publicarBotao')}
        </Link>
      </header>

      <div className="admin-events__filters">
        <SearchField
          className="admin-events__search"
          label={t('oportunidades.pesquisar')}
          placeholder={t('oportunidades.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="admin-events__chips" role="group" aria-label={t('oportunidades.filtrarTipo')}>
          {OPPORTUNITY_FILTERS.map((item) => (
            <Chip key={item.value} active={type === item.value} onClick={() => updateParams({ tipo: item.value })}>
              {item.label}
            </Chip>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status">
        {tc(rows.length, 'adminOportunidades.naLista.um', 'adminOportunidades.naLista.varios')}
      </p>
      <Table
        caption={t('adminOportunidades.tabela')}
        columns={columns}
        rows={rows}
        getRowKey={(item) => item.id}
        actions={renderActions}
        emptyMessage={emptyMessage}
      />
    </div>
  )
}

export default AdminOpportunitiesPage
