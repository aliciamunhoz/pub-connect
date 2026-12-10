import { Link, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import Tabs from '../../components/ui/Tabs'
import {
  BROADCAST_STATUS,
  SEPARADORES_NOTIFICACOES,
  contarSeparadores,
  dataEnvio,
  isSeparadorNotificacoes,
  notificacoesPorSeparador,
  numero,
} from '../../data/notificacoesAdmin'
import type { SeparadorNotificacoes } from '../../data/notificacoesAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { Broadcast } from '../../types'
import './EventsPage.css'
import './NotificationsPage.css'

/** Mensagem de lista vazia em cada separador. */
const EMPTY: Record<SeparadorNotificacoes, string> = {
  enviadas: 'Ainda não foram enviadas notificações.',
  agendadas: 'Não há notificações agendadas.',
  automaticas: 'Não há notificações automáticas.',
}

/** Envios em massa do administrador: enviados, agendados e automáticos. */
function AdminNotificationsPage() {
  useDocumentTitle('Notificações enviadas')
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()

  const tabParam = params.get('separador')
  // O separador vem do URL; por defeito, as enviadas.
  const tab: SeparadorNotificacoes = isSeparadorNotificacoes(tabParam) ? tabParam : 'enviadas'

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="admin-events__muted">Não foi possível carregar as notificações: {error}</p>
  if (!db) return <p className="admin-events__muted">A carregar…</p>

  const counts = contarSeparadores(db)
  const rows = notificacoesPorSeparador(db, tab)

  const columns: TableColumn<Broadcast>[] = [
    {
      key: 'titulo',
      header: 'Título',
      emphasis: true,
      render: (item) => (
        <span className="admin-notifications__cell" title={item.title}>
          {item.title}
        </span>
      ),
    },
    { key: 'tipo', header: 'Tipo', render: (item) => item.typeLabel },
    {
      key: 'destinatarios',
      header: 'Destinatários',
      render: (item) => {
        // Público e número de destinatários, ex.: "Estudantes de Informática (120)".
        const label = `${item.audience} (${numero(item.recipients)})`
        return (
          <span className="admin-notifications__cell" title={label}>
            {label}
          </span>
        )
      },
    },
    { key: 'canal', header: 'Canal', render: (item) => item.channelLabel },
    { key: 'data', header: 'Data', render: (item) => dataEnvio(item.sendAt) },
    {
      key: 'estado',
      header: 'Estado',
      render: (item) => <Badge tone={BROADCAST_STATUS[item.status].tone}>{BROADCAST_STATUS[item.status].label}</Badge>,
    },
  ]

  return (
    <div className="admin-events">
      <header className="admin-events__header">
        <div className="admin-events__heading">
          <h1 className="admin-events__heading-title">Notificações</h1>
          <p className="admin-events__muted">Histórico de alertas, lembretes e recomendações</p>
        </div>
        <Link to="/admin/notificacoes/nova" className="btn btn--primary btn--md">
          + Nova notificação
        </Link>
      </header>

      <Tabs
        label="Notificações por estado"
        items={SEPARADORES_NOTIFICACOES.map((item) => ({
          value: item.value,
          label: item.label,
          count: item.value === 'agendadas' ? counts.agendadas : undefined,
        }))}
        value={tab}
        onChange={(value) => {
          const merged = new URLSearchParams(params)
          if (value === 'enviadas') merged.delete('separador')
          else merged.set('separador', value)
          setParams(merged, { replace: true })
        }}
      >
        <Table
          caption="Histórico de notificações"
          columns={columns}
          rows={rows}
          getRowKey={(item) => item.id}
          emptyMessage={EMPTY[tab]}
        />
      </Tabs>
    </div>
  )
}

export default AdminNotificationsPage
