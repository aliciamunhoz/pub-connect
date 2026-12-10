import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import Button from '../../components/ui/Button'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aprovarPedido, recusarPedido } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import {
  dataDoPedido,
  pedidosDePermissaoAdmin,
  pedidosPermissaoCsv,
  pesquisarPedidosPermissao,
} from '../../data/pedidosPermissao'
import type { PedidoPermissao } from '../../data/pedidosPermissao'
import { FILTROS_PERFIL, contarPerfis, paginar, paginasVisiveis } from '../../data/utilizadores'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import './UsersPage.css'

/** Pedidos de permissão de organizador: pesquisa, aprovação, recusa e exportação CSV. */
function PermissionRequestsPage() {
  useDocumentTitle('Pedidos de permissão')
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)
  const [refusing, setRefusing] = useState<PedidoPermissao | null>(null)

  // Filtros e página vêm do URL, para o link e o botão "voltar" manterem o estado.
  const query = params.get('q') ?? ''
  const pageParam = Number(params.get('pagina'))
  const requestedPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1

  const updateParams = (next: { q?: string; pagina?: number }) => {
    const merged = new URLSearchParams(params)
    const nextQuery = next.q ?? query
    const nextPage = next.pagina ?? 1
    // Valores por defeito saem do URL; mudar de página cria uma entrada no histórico, os filtros substituem a atual.
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    if (nextPage > 1) merged.set('pagina', String(nextPage))
    else merged.delete('pagina')
    setParams(merged, { replace: next.pagina === undefined })
  }

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="users__muted">Não foi possível carregar os pedidos: {error}</p>
  if (!db || !sessionUser) return <p className="users__muted">A carregar…</p>

  const counts = contarPerfis(db.users)
  const requests = pedidosDePermissaoAdmin(db)
  const filtered = pesquisarPedidosPermissao(requests, query)
  const page = paginar(filtered, requestedPage)
  const pageList = paginasVisiveis(page.page, page.pages)

  const approve = async (item: PedidoPermissao) => {
    setBusy(item.pedido.id)
    try {
      await aprovarPedido(sessionUser.id, item.pedido)
      toast.success(`Pedido de ${item.user.name} aprovado`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível aprovar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  const refuse = async (recusa: Recusa) => {
    if (!refusing) return
    setBusy(refusing.pedido.id)
    try {
      // A ação diz se o requerente foi avisado, para o toast o indicar.
      const notified = await recusarPedido(sessionUser.id, refusing.pedido, recusa)
      toast.success(notified ? `Pedido de ${refusing.user.name} recusado · aviso enviado` : `Pedido de ${refusing.user.name} recusado`)
      setRefusing(null)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível recusar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  const exportCsv = () => {
    // Gera o CSV da lista filtrada e descarrega-o com um link temporário.
    const blob = new Blob([pedidosPermissaoCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'pedidos-de-permissao.csv'
    link.click()
    URL.revokeObjectURL(url)
    toast.success(filtered.length === 1 ? 'Lista exportada com 1 pedido' : `Lista exportada com ${filtered.length} pedidos`)
  }

  const columns: TableColumn<PedidoPermissao>[] = [
    { key: 'nome', header: 'Nome', emphasis: true, render: (item) => item.user.name },
    { key: 'email', header: 'Email', render: (item) => item.user.email },
    { key: 'pedido', header: 'Pedido', render: (item) => item.tipo },
    { key: 'ambito', header: 'Âmbito', render: (item) => item.ambito },
    { key: 'data', header: 'Data', render: (item) => dataDoPedido(item) },
  ]

  const renderActions = (item: PedidoPermissao) => (
    <>
      <Link
        to={`/admin/utilizadores/${encodeURIComponent(item.user.id)}/editar`}
        className="users__link"
        aria-label={`Ver pedido de ${item.user.name}`}
      >
        Ver
      </Link>
      <button
        type="button"
        className="users__link"
        disabled={busy !== null}
        aria-label={`Recusar pedido de ${item.user.name}`}
        onClick={() => setRefusing(item)}
      >
        Recusar
      </button>
      <Button
        size="sm"
        disabled={busy !== null}
        aria-label={`Aprovar pedido de ${item.user.name}`}
        onClick={() => approve(item)}
      >
        Aprovar
      </Button>
    </>
  )

  const summary =
    page.total === 0 ? 'Sem resultados' : `A mostrar ${page.from}–${page.to} de ${page.total.toLocaleString('pt-PT')}`

  return (
    <div className="users">
      <header className="users__header">
        <div className="users__heading">
          <h1 className="users__title">Utilizadores</h1>
          <p className="users__muted">Pedidos de permissão a aguardar decisão</p>
        </div>
        <div className="users__actions">
          <Button variant="secondary" disabled={filtered.length === 0} onClick={exportCsv}>
            Exportar CSV
          </Button>
          <Link to="/admin/utilizadores/novo" className="btn btn--primary btn--md">
            + Novo utilizador
          </Link>
        </div>
      </header>

      <div className="users__filters">
        <SearchField
          className="users__search"
          label="Pesquisar pedidos"
          placeholder="Pesquisar por nome ou email…"
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="users__chips" role="group" aria-label="Filtrar por perfil">
          {FILTROS_PERFIL.map((item) => (
            <Link
              key={item.value}
              to={item.value === 'todos' ? '/admin/utilizadores' : `/admin/utilizadores?perfil=${item.value}`}
              className="chip chip--neutral chip--interactive users__chip-link"
            >
              {item.label} ({counts[item.value].toLocaleString('pt-PT')})
            </Link>
          ))}
          <span className="chip chip--active users__chip-link" aria-current="page">
            Pedidos de permissão ({requests.length})
          </span>
        </div>
      </div>

      <p className="sr-only" role="status">
        {filtered.length === 1 ? '1 pedido encontrado' : `${filtered.length} pedidos encontrados`}
      </p>

      <Table
        caption="Pedidos de permissão a aguardar decisão"
        columns={columns}
        rows={page.items}
        getRowKey={(item) => item.pedido.id}
        actions={renderActions}
        emptyMessage={
          query ? `Nenhum pedido corresponde a “${query}”.` : 'Não há pedidos de permissão a aguardar decisão.'
        }
      />

      <div className="users__footer">
        <p className="users__muted users__summary">{summary}</p>
        {page.pages > 1 && (
          <nav className="users__pagination" aria-label="Paginação">
            <button
              type="button"
              className="users__page"
              disabled={page.page === 1}
              aria-label="Página anterior"
              onClick={() => updateParams({ pagina: page.page - 1 })}
            >
              <ChevronLeft size={14} strokeWidth={2.25} aria-hidden="true" />
            </button>
            {pageList.map((item, index) =>
              item === 'gap' ? (
                <span key={`gap-${index}`} className="users__page users__page--gap" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={['users__page', item === page.page ? 'is-current' : null].filter(Boolean).join(' ')}
                  aria-label={`Página ${item}`}
                  aria-current={item === page.page ? 'page' : undefined}
                  onClick={() => updateParams({ pagina: item })}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              className="users__page"
              disabled={page.page === page.pages}
              aria-label="Página seguinte"
              onClick={() => updateParams({ pagina: page.page + 1 })}
            >
              <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>

      <RefuseRequestModal
        target={refusing ? `${refusing.user.name} · ${refusing.tipo} · ${refusing.ambito}` : null}
        variant="permissao"
        busy={busy !== null}
        onClose={() => setRefusing(null)}
        onConfirm={refuse}
      />
    </div>
  )
}

export default PermissionRequestsPage
