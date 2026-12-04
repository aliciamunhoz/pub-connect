import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import Chip from '../../components/ui/Chip'
import Modal from '../../components/ui/Modal'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { USER_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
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

function UsersPage() {
  useDocumentTitle('Utilizadores')
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)
  const [deactivating, setDeactivating] = useState<User | null>(null)
  const [notify, setNotify] = useState(true)

  const perfilParam = params.get('perfil')
  const perfil: FiltroPerfil = isFiltroPerfil(perfilParam) ? perfilParam : 'todos'
  const query = params.get('q') ?? ''
  const pageParam = Number(params.get('pagina'))
  const requestedPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1

  const updateParams = (next: { perfil?: FiltroPerfil; q?: string; pagina?: number }) => {
    const merged = new URLSearchParams(params)
    const nextPerfil = next.perfil ?? perfil
    const nextQuery = next.q ?? query
    const nextPage = next.pagina ?? 1
    if (nextPerfil === 'todos') merged.delete('perfil')
    else merged.set('perfil', nextPerfil)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    if (nextPage > 1) merged.set('pagina', String(nextPage))
    else merged.delete('pagina')
    setParams(merged, { replace: next.pagina === undefined })
  }

  if (error) return <p className="users__muted">Não foi possível carregar os utilizadores: {error}</p>
  if (!db || !sessionUser) return <p className="users__muted">A carregar…</p>

  const counts = contarPerfis(db.users)
  const requests = pedidosDePermissao(db).length
  const filtered = filtrarUtilizadores(db.users, perfil, query)
  const page = paginar(filtered, requestedPage)
  const pageList = paginasVisiveis(page.page, page.pages)

  const setStatus = async (target: User, ativo: boolean) => {
    setBusy(target.id)
    try {
      await alterarEstadoConta(sessionUser.id, target.id, ativo)
      setDeactivating(null)
      if (ativo) {
        toast.success(`Conta de ${target.name} reativada`)
      } else {
        toast.show(`Conta de ${target.name} desativada`, {
          tone: 'success',
          duration: 6000,
          action: {
            label: 'Desfazer',
            onClick: () => {
              alterarEstadoConta(sessionUser.id, target.id, true).catch((err: unknown) =>
                toast.info(err instanceof Error ? err.message : 'Não foi possível desfazer.'),
              )
            },
          },
        })
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível alterar o estado da conta.')
    } finally {
      setBusy(null)
    }
  }

  const exportCsv = () => {
    const blob = new Blob([utilizadoresCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = perfil === 'todos' ? 'utilizadores.csv' : `utilizadores-${perfil}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(filtered.length === 1 ? 'Lista exportada com 1 utilizador' : `Lista exportada com ${filtered.length} utilizadores`)
  }

  const columns: TableColumn<User>[] = [
    { key: 'nome', header: 'Nome', emphasis: true, render: (user) => user.name },
    { key: 'email', header: 'Email', render: (user) => user.email },
    { key: 'papel', header: 'Papel', render: (user) => papelDe(user) },
    { key: 'curso', header: 'Curso / Serviço', render: (user) => cursoOuServico(user) },
    {
      key: 'estado',
      header: 'Estado',
      render: (user) => <Badge tone={USER_STATUS[user.status].tone}>{USER_STATUS[user.status].label}</Badge>,
    },
  ]

  const renderActions = (user: User) => {
    const self = user.id === sessionUser.id
    return (
      <>
        <Link
          to={`/admin/utilizadores/${encodeURIComponent(user.id)}/editar`}
          className="users__link"
          aria-label={`Editar ${user.name}`}
        >
          Editar
        </Link>
        {user.status === 'inativo' ? (
          <button
            type="button"
            className="users__link"
            disabled={busy === user.id}
            aria-label={`Reativar ${user.name}`}
            onClick={() => setStatus(user, true)}
          >
            Reativar
          </button>
        ) : (
          <button
            type="button"
            className="users__link"
            disabled={self || busy === user.id}
            title={self ? 'Não podes desativar a tua própria conta' : undefined}
            aria-label={`Desativar ${user.name}`}
            onClick={() => {
              setNotify(true)
              setDeactivating(user)
            }}
          >
            Desativar
          </button>
        )}
      </>
    )
  }

  const summary =
    page.total === 0
      ? 'Sem resultados'
      : `A mostrar ${page.from}–${page.to} de ${page.total.toLocaleString('pt-PT')}`

  return (
    <div className="users">
      <header className="users__header">
        <div className="users__heading">
          <h1 className="users__title">Utilizadores</h1>
          <p className="users__muted">Gerir contas, papéis e permissões</p>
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
          label="Pesquisar utilizadores"
          placeholder="Pesquisar por nome ou email…"
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="users__chips" role="group" aria-label="Filtrar por perfil">
          {FILTROS_PERFIL.map((item) => (
            <Chip key={item.value} active={perfil === item.value} onClick={() => updateParams({ perfil: item.value })}>
              {item.label} ({counts[item.value].toLocaleString('pt-PT')})
            </Chip>
          ))}
          <Link to="/admin/utilizadores/pedidos" className="chip chip--neutral chip--interactive users__chip-link">
            Pedidos de permissão ({requests})
          </Link>
        </div>
      </div>

      <p className="sr-only" role="status">
        {filtered.length === 1 ? '1 utilizador encontrado' : `${filtered.length} utilizadores encontrados`}
      </p>

      <Table
        caption="Utilizadores da plataforma"
        columns={columns}
        rows={page.items}
        getRowKey={(user) => user.id}
        actions={renderActions}
        emptyMessage={
          query ? `Nenhum utilizador corresponde a “${query}”.` : 'Não há utilizadores com este perfil.'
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

      <Modal
        open={deactivating !== null}
        onClose={() => setDeactivating(null)}
        icon="!"
        title="Desativar conta?"
        className="users__modal"
        description="A conta deixa de poder iniciar sessão na UPB Connect. Os dados e o histórico são mantidos e a conta pode ser reativada a qualquer momento."
        actions={
          <>
            <Button variant="secondary" onClick={() => setDeactivating(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={busy !== null}
              onClick={() => deactivating && setStatus(deactivating, false)}
            >
              Desativar conta
            </Button>
          </>
        }
      >
        {deactivating && (
          <div className="users__modal-body">
            <p className="users__modal-target">
              {deactivating.name} · {deactivating.email}
            </p>
            <Checkbox
              label="Avisar o utilizador por email"
              checked={notify}
              onChange={(change) => setNotify(change.target.checked)}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}

export default UsersPage
