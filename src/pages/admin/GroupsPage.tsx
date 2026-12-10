import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ArchiveGroupModal from '../../components/admin/ArchiveGroupModal'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import GroupCard from '../../components/groups/GroupCard'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { GROUP_FILTERS, filtrarGrupos, isGroupFilter } from '../../data/grupos'
import type { GroupFilter } from '../../data/grupos'
import { adminGroupPath, arquivarGrupo, gruposDoAdmin, pedidosDeCriacao } from '../../data/gruposAdmin'
import type { PedidoCriacao } from '../../data/gruposAdmin'
import { aprovarPedido, recusarPedido } from '../../data/painelAdmin'
import type { Recusa } from '../../data/painelAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { Group } from '../../types'
import '../estudante/GroupsPage.css'
import './GroupsPage.css'

/** Grupos ativos e pedidos de criação de grupos, com aprovação, recusa e arquivo. */
function AdminGroupsPage() {
  useDocumentTitle('Grupos e Comunidades')
  const { user } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const requestsTitle = useRef<HTMLHeadingElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [refusing, setRefusing] = useState<PedidoCriacao | null>(null)
  const [archiving, setArchiving] = useState<Group | null>(null)

  // Filtros vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const type: GroupFilter = isGroupFilter(typeParam) ? typeParam : 'todos'
  const query = params.get('q') ?? ''

  const updateParams = (next: { tipo?: GroupFilter; q?: string }) => {
    const merged = new URLSearchParams(params)
    const nextType = next.tipo ?? type
    const nextQuery = next.q ?? query
    // Valores por defeito saem do URL; os filtros substituem a entrada do histórico em vez de criar uma nova.
    if (nextType === 'todos') merged.delete('tipo')
    else merged.set('tipo', nextType)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="groups__empty">Não foi possível carregar os grupos: {error}</p>
  if (!db || !user) return <p className="groups__empty">A carregar…</p>

  const groups = filtrarGrupos(gruposDoAdmin(db), type, query)
  const requests = pedidosDeCriacao(db)
  const activeFilter = GROUP_FILTERS.find((item) => item.value === type)

  const approve = async (request: PedidoCriacao) => {
    setBusy(request.id)
    try {
      await aprovarPedido(user.id, request)
      toast.success(`Grupo “${request.group.name}” aprovado e visível para os estudantes`)
      // Devolve o foco ao título da lista, porque o botão clicado desapareceu.
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível aprovar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  const confirmRefuse = async (recusa: Recusa) => {
    if (!refusing) return
    // Guarda o pedido antes de fechar o modal.
    const request = refusing
    setBusy(request.id)
    try {
      const notified = await recusarPedido(user.id, request, recusa)
      setRefusing(null)
      toast.success(notified ? 'Pedido recusado. Quem o submeteu foi avisado.' : 'Pedido recusado.')
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível recusar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  const confirmArchive = async (group: Group, avisar: boolean) => {
    setBusy(group.id)
    try {
      await arquivarGrupo(user.id, group.id, avisar)
      setArchiving(null)
      toast.success(`Grupo “${group.name}” arquivado`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível arquivar o grupo.')
    } finally {
      setBusy(null)
    }
  }

  const renderActions = (group: Group) => (
    <div className="admin-groups__actions">
      <Link to={adminGroupPath(group.id)} className="btn btn--secondary btn--sm" aria-label={`Editar ${group.name}`}>
        Editar
      </Link>
      <Button
        variant="link"
        size="sm"
        className="admin-groups__archive"
        disabled={busy !== null}
        aria-label={`Arquivar ${group.name}`}
        onClick={() => setArchiving(group)}
      >
        Arquivar
      </Button>
    </div>
  )

  return (
    <div className="groups">
      <header className="groups__header">
        <div className="groups__heading">
          <h1 className="groups__title">Grupos e Comunidades</h1>
          <p className="groups__subtitle">Grupos de estudo, núcleos, associações e clubes</p>
        </div>
        <Link to="/admin/grupos/novo" className="btn btn--primary btn--md">
          + Novo grupo
        </Link>
      </header>

      <div className="groups__filters">
        <SearchField
          className="groups__search"
          label="Pesquisar grupos"
          placeholder="Pesquisar grupos…"
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="groups__chips" role="group" aria-label="Filtrar por tipo de grupo">
          {GROUP_FILTERS.map((filter) => (
            <Chip key={filter.value} active={type === filter.value} onClick={() => updateParams({ tipo: filter.value })}>
              {filter.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="admin-groups__layout">
        <section aria-label="Grupos ativos" className="admin-groups__main">
          <p className="sr-only" role="status">
            {groups.length === 1 ? '1 grupo encontrado' : `${groups.length} grupos encontrados`}
          </p>
          {groups.length === 0 ? (
            <div className="groups__empty-state">
              <p className="groups__empty">
                {query
                  ? `Nenhum grupo corresponde a “${query}”${type !== 'todos' ? ` em ${activeFilter?.label}` : ''}.`
                  : `Ainda não há ${activeFilter?.label.toLowerCase()} ativos.`}
              </p>
              <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
                Limpar filtros
              </Button>
            </div>
          ) : (
            <ul className="groups__grid admin-groups__grid">
              {groups.map((group) => (
                <li key={group.id}>
                  <GroupCard group={group} href={adminGroupPath(group.id)} action={renderActions(group)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <Card as="section" aria-labelledby="admin-pedidos-criacao" className="admin-groups__requests">
          <h2 id="admin-pedidos-criacao" ref={requestsTitle} tabIndex={-1} className="admin-groups__requests-title">
            Pedidos de criação ({requests.length})
          </h2>
          {requests.length === 0 ? (
            <p className="groups__empty">Não há pedidos de criação a aguardar aprovação.</p>
          ) : (
            <ul className="admin-groups__request-list">
              {requests.map((request) => (
                <li key={request.id} className="admin-groups__request">
                  <div className="admin-groups__request-text">
                    <span className="admin-groups__request-name">{request.group.name}</span>
                    <span className="admin-groups__request-meta">{request.requester}</span>
                    {request.kind === 'permissao' && (
                      <span className="admin-groups__request-meta">Inclui permissão de organizador</span>
                    )}
                  </div>
                  <div className="admin-groups__request-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy !== null}
                      aria-label={`Recusar pedido: ${request.group.name}`}
                      onClick={() => setRefusing(request)}
                    >
                      Recusar
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy !== null}
                      aria-label={`Aprovar pedido: ${request.group.name}`}
                      onClick={() => approve(request)}
                    >
                      Aprovar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <RefuseRequestModal
        target={refusing?.title ?? null}
        busy={busy !== null}
        onClose={() => setRefusing(null)}
        onConfirm={confirmRefuse}
      />
      <ArchiveGroupModal
        group={archiving}
        busy={busy !== null}
        onClose={() => setArchiving(null)}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

export default AdminGroupsPage
