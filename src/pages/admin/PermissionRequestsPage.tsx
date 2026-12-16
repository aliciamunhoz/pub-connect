import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import Button from '../../components/ui/Button'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { formatNumber } from '../../utils/format'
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
  const { t, tc } = useLanguage()
  useDocumentTitle(t('pedidosPermissao.titulo'))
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
  if (error) return <p className="users__muted">{t('pedidosPermissao.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="users__muted">{t('comum.aCarregar')}</p>

  const counts = contarPerfis(db.users)
  const requests = pedidosDePermissaoAdmin(db)
  const filtered = pesquisarPedidosPermissao(requests, query)
  const page = paginar(filtered, requestedPage)
  const pageList = paginasVisiveis(page.page, page.pages)

  const approve = async (item: PedidoPermissao) => {
    setBusy(item.pedido.id)
    try {
      await aprovarPedido(sessionUser.id, item.pedido)
      toast.success(t('pedidosPermissao.aprovado', { name: item.user.name }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('editarUtilizador.erroAprovar'))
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
      toast.success(t(notified ? 'pedidosPermissao.recusadoAviso' : 'pedidosPermissao.recusado', { name: refusing.user.name }))
      setRefusing(null)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('editarUtilizador.erroRecusar'))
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
    link.download = `${t('pedidosPermissao.ficheiro')}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(tc(filtered.length, 'pedidosPermissao.exportada.um', 'pedidosPermissao.exportada.varios'))
  }

  const columns: TableColumn<PedidoPermissao>[] = [
    { key: 'nome', header: t('listaUtilizadores.colNome'), emphasis: true, render: (item) => item.user.name },
    { key: 'email', header: t('listaUtilizadores.colEmail'), render: (item) => item.user.email },
    { key: 'pedido', header: t('pedidosPermissao.csvPedido'), render: (item) => item.tipo },
    { key: 'ambito', header: t('pedidosPermissao.csvAmbito'), render: (item) => item.ambito },
    { key: 'data', header: t('pedidosPermissao.csvData'), render: (item) => dataDoPedido(item) },
  ]

  const renderActions = (item: PedidoPermissao) => (
    <>
      <Link
        to={`/admin/utilizadores/${encodeURIComponent(item.user.id)}/editar`}
        className="users__link"
        aria-label={t('pedidosPermissao.verDe', { name: item.user.name })}
      >
        {t('pedidosPermissao.ver')}
      </Link>
      <button
        type="button"
        className="users__link"
        disabled={busy !== null}
        aria-label={t('pedidosPermissao.recusarDe', { name: item.user.name })}
        onClick={() => setRefusing(item)}
      >
        {t('editarUtilizador.recusar')}
      </button>
      <Button
        size="sm"
        disabled={busy !== null}
        aria-label={t('pedidosPermissao.aprovarDe', { name: item.user.name })}
        onClick={() => approve(item)}
      >
        {t('editarUtilizador.aprovar')}
      </Button>
    </>
  )

  const summary =
    page.total === 0
      ? t('listaUtilizadores.semResultados')
      : t('listaUtilizadores.aMostrar', { from: page.from, to: page.to, total: formatNumber(page.total) })

  return (
    <div className="users">
      <header className="users__header">
        <div className="users__heading">
          <h1 className="users__title">{t('listaUtilizadores.titulo')}</h1>
          <p className="users__muted">{t('pedidosPermissao.subtitulo')}</p>
        </div>
        <div className="users__actions">
          <Button variant="secondary" disabled={filtered.length === 0} onClick={exportCsv}>
            {t('listaUtilizadores.exportar')}
          </Button>
          <Link to="/admin/utilizadores/novo" className="btn btn--primary btn--md">
            {t('listaUtilizadores.novo')}
          </Link>
        </div>
      </header>

      <div className="users__filters">
        <SearchField
          className="users__search"
          label={t('pedidosPermissao.pesquisar')}
          placeholder={t('listaUtilizadores.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="users__chips" role="group" aria-label={t('listaUtilizadores.filtrarPerfil')}>
          {FILTROS_PERFIL.map((item) => (
            <Link
              key={item.value}
              to={item.value === 'todos' ? '/admin/utilizadores' : `/admin/utilizadores?perfil=${item.value}`}
              className="chip chip--neutral chip--interactive users__chip-link"
            >
              {item.label} ({formatNumber(counts[item.value])})
            </Link>
          ))}
          <span className="chip chip--active users__chip-link" aria-current="page">
            {t('listaUtilizadores.pedidos', { count: requests.length })}
          </span>
        </div>
      </div>

      <p className="sr-only" role="status">
        {tc(filtered.length, 'pedidosPermissao.encontrados.um', 'pedidosPermissao.encontrados.varios')}
      </p>

      <Table
        caption={t('pedidosPermissao.subtitulo')}
        columns={columns}
        rows={page.items}
        getRowKey={(item) => item.pedido.id}
        actions={renderActions}
        emptyMessage={
          query ? t('pedidosPermissao.nenhum', { query }) : t('pedidosPermissao.vazio')
        }
      />

      <div className="users__footer">
        <p className="users__muted users__summary">{summary}</p>
        {page.pages > 1 && (
          <nav className="users__pagination" aria-label={t('listaUtilizadores.paginacao')}>
            <button
              type="button"
              className="users__page"
              disabled={page.page === 1}
              aria-label={t('listaUtilizadores.paginaAnterior')}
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
                  aria-label={t('listaUtilizadores.pagina', { page: item })}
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
              aria-label={t('listaUtilizadores.paginaSeguinte')}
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
