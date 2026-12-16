import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import DeactivateUserModal from '../../components/admin/DeactivateUserModal'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { USER_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { formatNumber } from '../../utils/format'
import { useToast } from '../../context/useToast'
import {
  FILTROS_PERFIL,
  alterarEstadoConta,
  contarPerfis,
  cursoOuServico,
  filtrarUtilizadores,
  isFiltroPerfil,
  paginar,
  paginasVisiveis,
  papelDe,
  pedidosDePermissao,
  utilizadoresCsv,
} from '../../data/utilizadores'
import type { FiltroPerfil } from '../../data/utilizadores'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { User } from '../../types'
import './UsersPage.css'

/** Gestão de utilizadores: filtros por perfil, pesquisa, paginação, desativação e exportação CSV. */
function UsersPage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('listaUtilizadores.titulo'))
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)
  const [deactivating, setDeactivating] = useState<User | null>(null)

  // Filtros e página vêm do URL, para o link e o botão "voltar" manterem o estado.
  const perfilParam = params.get('perfil')
  const perfil: FiltroPerfil = isFiltroPerfil(perfilParam) ? perfilParam : 'todos'
  const query = params.get('q') ?? ''
  const pageParam = Number(params.get('pagina'))
  // Página inválida ou ausente no URL conta como a primeira.
  const requestedPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1

  const updateParams = (next: { perfil?: FiltroPerfil; q?: string; pagina?: number }) => {
    const merged = new URLSearchParams(params)
    const nextPerfil = next.perfil ?? perfil
    const nextQuery = next.q ?? query
    const nextPage = next.pagina ?? 1
    // Valores por defeito saem do URL; mudar de página cria uma entrada no histórico, os filtros substituem a atual.
    if (nextPerfil === 'todos') merged.delete('perfil')
    else merged.set('perfil', nextPerfil)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    if (nextPage > 1) merged.set('pagina', String(nextPage))
    else merged.delete('pagina')
    setParams(merged, { replace: next.pagina === undefined })
  }

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="users__muted">{t('listaUtilizadores.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="users__muted">{t('comum.aCarregar')}</p>

  const counts = contarPerfis(db.users)
  const requests = pedidosDePermissao(db).length
  const filtered = filtrarUtilizadores(db.users, perfil, query)
  // Divide a lista filtrada em páginas e escolhe os números de página a mostrar.
  const page = paginar(filtered, requestedPage)
  const pageList = paginasVisiveis(page.page, page.pages)

  const setStatus = async (target: User, ativo: boolean) => {
    setBusy(target.id)
    try {
      await alterarEstadoConta(sessionUser.id, target.id, ativo)
      setDeactivating(null)
      // Desativar deixa um toast com "Desfazer" durante 6 segundos.
      if (ativo) {
        toast.success(t('listaUtilizadores.reativada', { name: target.name }))
      } else {
        toast.show(t('listaUtilizadores.desativada', { name: target.name }), {
          tone: 'success',
          duration: 6000,
          action: {
            label: t('listaUtilizadores.desfazer'),
            onClick: () => {
              alterarEstadoConta(sessionUser.id, target.id, true).catch((err: unknown) =>
                toast.info(err instanceof Error ? err.message : t('listaUtilizadores.erroDesfazer')),
              )
            },
          },
        })
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('listaUtilizadores.erroEstado'))
    } finally {
      setBusy(null)
    }
  }

  const exportCsv = () => {
    // Gera o CSV da lista filtrada e descarrega-o com um link temporário.
    const blob = new Blob([utilizadoresCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    // Nome do ficheiro no idioma atual, ex.: "utilizadores.csv" ou "users-estudante.csv".
    const fileName = t('listaUtilizadores.ficheiro')
    link.download = perfil === 'todos' ? `${fileName}.csv` : `${fileName}-${perfil}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(tc(filtered.length, 'listaUtilizadores.exportada.um', 'listaUtilizadores.exportada.varios'))
  }

  const columns: TableColumn<User>[] = [
    { key: 'nome', header: t('listaUtilizadores.colNome'), emphasis: true, render: (user) => user.name },
    { key: 'email', header: t('listaUtilizadores.colEmail'), render: (user) => user.email },
    { key: 'papel', header: t('listaUtilizadores.colPapel'), render: (user) => papelDe(user) },
    { key: 'curso', header: t('listaUtilizadores.colCurso'), render: (user) => cursoOuServico(user) },
    {
      key: 'estado',
      header: t('listaUtilizadores.colEstado'),
      render: (user) => <Badge tone={USER_STATUS[user.status].tone}>{USER_STATUS[user.status].label}</Badge>,
    },
  ]

  const renderActions = (user: User) => {
    // O administrador não pode desativar a própria conta.
    const self = user.id === sessionUser.id
    return (
      <>
        <Link
          to={`/admin/utilizadores/${encodeURIComponent(user.id)}/editar`}
          className="users__link"
          aria-label={t('listaUtilizadores.editarNome', { name: user.name })}
        >
          {t('listaUtilizadores.editar')}
        </Link>
        {user.status === 'inativo' ? (
          <button
            type="button"
            className="users__link"
            disabled={busy === user.id}
            aria-label={t('listaUtilizadores.reativarNome', { name: user.name })}
            onClick={() => setStatus(user, true)}
          >
            {t('listaUtilizadores.reativar')}
          </button>
        ) : (
          <button
            type="button"
            className="users__link"
            disabled={self || busy === user.id}
            title={self ? t('listaUtilizadores.naoPropria') : undefined}
            aria-label={t('listaUtilizadores.desativarNome', { name: user.name })}
            onClick={() => setDeactivating(user)}
          >
            {t('listaUtilizadores.desativar')}
          </button>
        )}
      </>
    )
  }

  const summary =
    page.total === 0
      ? t('listaUtilizadores.semResultados')
      : t('listaUtilizadores.aMostrar', { from: page.from, to: page.to, total: formatNumber(page.total) })

  return (
    <div className="users">
      <header className="users__header">
        <div className="users__heading">
          <h1 className="users__title">{t('listaUtilizadores.titulo')}</h1>
          <p className="users__muted">{t('listaUtilizadores.subtitulo')}</p>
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
          label={t('listaUtilizadores.pesquisar')}
          placeholder={t('listaUtilizadores.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="users__chips" role="group" aria-label={t('listaUtilizadores.filtrarPerfil')}>
          {FILTROS_PERFIL.map((item) => (
            <Chip key={item.value} active={perfil === item.value} onClick={() => updateParams({ perfil: item.value })}>
              {item.label} ({formatNumber(counts[item.value])})
            </Chip>
          ))}
          <Link to="/admin/utilizadores/pedidos" className="chip chip--neutral chip--interactive users__chip-link">
            {t('listaUtilizadores.pedidos', { count: requests })}
          </Link>
        </div>
      </div>

      <p className="sr-only" role="status">
        {tc(filtered.length, 'listaUtilizadores.encontrados.um', 'listaUtilizadores.encontrados.varios')}
      </p>

      <Table
        caption={t('listaUtilizadores.tabela')}
        columns={columns}
        rows={page.items}
        getRowKey={(user) => user.id}
        actions={renderActions}
        emptyMessage={
          query ? t('listaUtilizadores.nenhum', { query }) : t('listaUtilizadores.semPerfil')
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

      <DeactivateUserModal
        user={deactivating}
        busy={busy !== null}
        onClose={() => setDeactivating(null)}
        onConfirm={(target) => setStatus(target, false)}
      />
    </div>
  )
}

export default UsersPage
