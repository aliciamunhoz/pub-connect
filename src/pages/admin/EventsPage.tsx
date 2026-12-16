import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import Tabs from '../../components/ui/Tabs'
import { EVENT_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aprovarEvento } from '../../data/admin'
import { EVENT_FILTERS, filtrarEventos, isEventFilter } from '../../data/agenda'
import type { EventFilter } from '../../data/agenda'
import {
  SEPARADORES_ADMIN,
  adminEventPath,
  contarSeparadoresAdmin,
  eventosDoAdmin,
  inscritosLabel,
  isSeparadorAdmin,
  porSeparadorAdmin,
} from '../../data/eventosAdmin'
import type { SeparadorAdmin } from '../../data/eventosAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AcademicEvent } from '../../types'
import { eventTypeLabel } from '../../i18n/labels'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './EventsPage.css'

/** Lista de eventos do administrador, com separadores por estado e pesquisa. */
function AdminEventsPage() {
  const { user } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const { t, tc } = useLanguage()
  useDocumentTitle(t('adminEventos.titulo'))
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)

  // Filtros vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const type: EventFilter = isEventFilter(typeParam) ? typeParam : 'todos'
  const tabParam = params.get('estado')
  const tab: SeparadorAdmin = isSeparadorAdmin(tabParam) ? tabParam : 'todos'
  const query = params.get('q') ?? ''

  const updateParams = (next: { tipo?: EventFilter; estado?: SeparadorAdmin; q?: string }) => {
    const merged = new URLSearchParams(params)
    const values = { tipo: next.tipo ?? type, estado: next.estado ?? tab, q: next.q ?? query }
    // Valores por defeito saem do URL; os filtros substituem a entrada do histórico em vez de criar uma nova.
    if (values.tipo === 'todos') merged.delete('tipo')
    else merged.set('tipo', values.tipo)
    if (values.estado === 'todos') merged.delete('estado')
    else merged.set('estado', values.estado)
    if (values.q) merged.set('q', values.q)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="admin-events__muted">{t('adminEventos.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="admin-events__muted">{t('comum.aCarregar')}</p>

  const filtered = filtrarEventos(eventosDoAdmin(db), type, query)
  // Os contadores dos separadores respeitam o tipo e a pesquisa.
  const counts = contarSeparadoresAdmin(filtered)
  const rows = porSeparadorAdmin(filtered, tab)

  const approve = async (event: AcademicEvent) => {
    setBusy(event.id)
    try {
      await aprovarEvento(user.id, event.id)
      toast.success(t('adminEventos.aprovado', { title: event.title }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('adminEventos.erroAprovar'))
    } finally {
      setBusy(null)
    }
  }

  const columns: TableColumn<AcademicEvent>[] = [
    {
      key: 'evento',
      header: t('adminEventos.colEvento'),
      emphasis: true,
      render: (event) => (
        <Link to={adminEventPath(event.id)} className="admin-events__title">
          {event.title}
        </Link>
      ),
    },
    { key: 'tipo', header: t('adminEventos.colTipo'), render: (event) => eventTypeLabel(event) },
    { key: 'data', header: t('adminEventos.colData'), render: (event) => joinMeta(formatDate(event.date), formatTime(event.date)) },
    { key: 'organizador', header: t('adminEventos.colOrganizador'), render: (event) => event.organizer },
    { key: 'inscritos', header: t('adminEventos.colInscritos'), render: (event) => inscritosLabel(event) },
    {
      key: 'estado',
      header: t('adminEventos.colEstado'),
      render: (event) => <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</Badge>,
    },
  ]

  const renderActions = (event: AcademicEvent) => (
    <>
      {event.status === 'pendente' && (
        <Button size="sm" disabled={busy !== null} aria-label={t('adminEventos.aprovarDe', { title: event.title })} onClick={() => approve(event)}>
          {t('adminEventos.aprovar')}
        </Button>
      )}
      <Link to={adminEventPath(event.id)} className="admin-events__link" aria-label={t('adminEventos.verDe', { title: event.title })}>
        {t('adminEventos.ver')}
      </Link>
      {event.status === 'publicado' && (
        <Link to={adminEventPath(event.id, 'editar')} className="admin-events__link" aria-label={t('adminEventos.editarDe', { title: event.title })}>
          {t('adminEventos.editar')}
        </Link>
      )}
    </>
  )

  const activeFilter = EVENT_FILTERS.find((item) => item.value === type)
  // Mensagem de lista vazia adaptada à pesquisa ou ao separador.
  const emptyMessage = query
    ? t('adminEventos.vazioPesquisa', { query })
    : tab === 'pendentes'
      ? t('adminEventos.vazioPendentes')
      : tab === 'cancelados'
        ? t('adminEventos.vazioCancelados')
        : // Com um tipo escolhido diz qual (ex.: "workshops"); com "Todos" usa a frase genérica.
          activeFilter && type !== 'todos'
          ? t('adminEventos.vazioTipo', { type: activeFilter.label.toLowerCase() })
          : t('adminEventos.vazio')

  return (
    <div className="admin-events">
      <header className="admin-events__header">
        <div className="admin-events__heading">
          <h1 className="admin-events__heading-title">{t('adminEventos.titulo')}</h1>
          <p className="admin-events__muted">{t('adminEventos.subtitulo')}</p>
        </div>
        <Link to="/admin/eventos/novo" className="btn btn--primary btn--md">
          {t('adminEventos.criar')}
        </Link>
      </header>

      <div className="admin-events__filters">
        <SearchField
          className="admin-events__search"
          label={t('adminEventos.pesquisar')}
          placeholder={t('adminEventos.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="admin-events__chips" role="group" aria-label={t('adminEventos.filtrarTipo')}>
          {EVENT_FILTERS.map((item) => (
            <Chip key={item.value} active={type === item.value} onClick={() => updateParams({ tipo: item.value })}>
              {item.label}
            </Chip>
          ))}
        </div>
      </div>

      <Tabs
        label={t('adminEventos.estados')}
        items={SEPARADORES_ADMIN.map((item) => ({ value: item.value, label: `${item.label} (${counts[item.value]})` }))}
        value={tab}
        onChange={(value) => updateParams({ estado: isSeparadorAdmin(value) ? value : 'todos' })}
      >
        <p className="sr-only" role="status">
          {tc(rows.length, 'adminEventos.naLista.um', 'adminEventos.naLista.varios')}
        </p>
        <Table
          caption={t('adminEventos.tabela')}
          columns={columns}
          rows={rows}
          getRowKey={(event) => event.id}
          actions={renderActions}
          emptyMessage={emptyMessage}
        />
      </Tabs>
    </div>
  )
}

export default AdminEventsPage
