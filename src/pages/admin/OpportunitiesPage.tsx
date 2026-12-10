import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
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
import type { Opportunity } from '../../types'
import { formatDate } from '../../utils/format'
import './EventsPage.css'

/** Lista de oportunidades do administrador, com arquivo e reativação. */
function AdminOpportunitiesPage() {
  useDocumentTitle('Oportunidades')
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
  if (error) return <p className="admin-events__muted">Não foi possível carregar as oportunidades: {error}</p>
  if (!db || !user) return <p className="admin-events__muted">A carregar…</p>

  // Atuais primeiro (por prazo), arquivadas no fim.
  const rows = filtrarOportunidades(oportunidadesDoAdmin(db), type, query)

  const changeStatus = async (item: Opportunity, status: 'ativa' | 'arquivada') => {
    setBusy(item.id)
    try {
      await alterarEstadoOportunidade(user.id, item.id, status)
      toast.success(status === 'arquivada' ? `“${item.title}” arquivada` : `“${item.title}” reativada`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível alterar a oportunidade.')
    } finally {
      setBusy(null)
    }
  }

  const columns: TableColumn<Opportunity>[] = [
    {
      key: 'tipo',
      header: 'Tipo',
      render: (item) => <Chip tone={OPPORTUNITY_TYPE_TONE[item.type]}>{item.typeLabel}</Chip>,
    },
    { key: 'titulo', header: 'Título / área', emphasis: true, render: (item) => item.title },
    { key: 'entidade', header: 'Entidade', render: (item) => item.entity },
    { key: 'prazo', header: 'Prazo', render: (item) => formatDate(item.deadline) },
    { key: 'interessados', header: 'Interessados', render: (item) => item.interested },
    {
      key: 'estado',
      header: 'Estado',
      render: (item) => <Badge tone={OPPORTUNITY_STATUS[item.status].tone}>{OPPORTUNITY_STATUS[item.status].label}</Badge>,
    },
  ]

  const renderActions = (item: Opportunity) => (
    <>
      <Link to={adminOpportunityPath(item.id)} className="admin-events__link" aria-label={`Editar ${item.title}`}>
        Editar
      </Link>
      <Button
        variant="link"
        size="sm"
        className="admin-events__link"
        disabled={busy !== null}
        aria-label={`${item.status === 'arquivada' ? 'Reativar' : 'Arquivar'} ${item.title}`}
        onClick={() => changeStatus(item, item.status === 'arquivada' ? 'ativa' : 'arquivada')}
      >
        {item.status === 'arquivada' ? 'Reativar' : 'Arquivar'}
      </Button>
    </>
  )

  const activeFilter = OPPORTUNITY_FILTERS.find((item) => item.value === type)
  const emptyMessage = query
    ? `Nenhuma oportunidade corresponde a “${query}”.`
    : `Não há ${type === 'todas' ? 'oportunidades' : activeFilter?.label.toLowerCase()} nesta lista.`

  return (
    <div className="admin-events">
      <header className="admin-events__header">
        <div className="admin-events__heading">
          <h1 className="admin-events__heading-title">Centro de Oportunidades</h1>
          <p className="admin-events__muted">Estágios, voluntariado, bolsas, investigação e mobilidade</p>
        </div>
        <Link to="/admin/oportunidades/nova" className="btn btn--primary btn--md">
          + Publicar oportunidade
        </Link>
      </header>

      <div className="admin-events__filters">
        <SearchField
          className="admin-events__search"
          label="Pesquisar oportunidades"
          placeholder="Pesquisar oportunidades…"
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="admin-events__chips" role="group" aria-label="Filtrar por tipo de oportunidade">
          {OPPORTUNITY_FILTERS.map((item) => (
            <Chip key={item.value} active={type === item.value} onClick={() => updateParams({ tipo: item.value })}>
              {item.label}
            </Chip>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status">
        {rows.length === 1 ? '1 oportunidade na lista' : `${rows.length} oportunidades na lista`}
      </p>
      <Table
        caption="Oportunidades publicadas e rascunhos"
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
