import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ArchiveGroupModal from '../../components/admin/ArchiveGroupModal'
import RefuseRequestModal from '../../components/admin/RefuseRequestModal'
import GroupCard from '../../components/groups/GroupCard'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { useLanguage } from '../../context/useLanguage'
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
  const { t, tc } = useLanguage()
  useDocumentTitle(t('adminGrupos.titulo'))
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
  if (error) return <p className="groups__empty">{t('adminGrupos.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="groups__empty">{t('comum.aCarregar')}</p>

  const groups = filtrarGrupos(gruposDoAdmin(db), type, query)
  const requests = pedidosDeCriacao(db)
  const activeFilter = GROUP_FILTERS.find((item) => item.value === type)

  const approve = async (request: PedidoCriacao) => {
    setBusy(request.id)
    try {
      await aprovarPedido(user.id, request)
      toast.success(t('adminGrupos.aprovado', { name: request.group.name }))
      // Devolve o foco ao título da lista, porque o botão clicado desapareceu.
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('adminGrupos.erroAprovar'))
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
      toast.success(notified ? t('adminGrupos.recusadoAvisado') : t('adminGrupos.recusado'))
      requestsTitle.current?.focus()
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('adminGrupos.erroRecusar'))
    } finally {
      setBusy(null)
    }
  }

  const confirmArchive = async (group: Group, avisar: boolean) => {
    setBusy(group.id)
    try {
      await arquivarGrupo(user.id, group.id, avisar)
      setArchiving(null)
      toast.success(t('adminGrupos.arquivado', { name: group.name }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('adminGrupos.erroArquivar'))
    } finally {
      setBusy(null)
    }
  }

  const renderActions = (group: Group) => (
    <div className="admin-groups__actions">
      <Link to={adminGroupPath(group.id)} className="btn btn--secondary btn--sm" aria-label={t('adminGrupos.editarDe', { name: group.name })}>
        {t('adminGrupos.editar')}
      </Link>
      <Button
        variant="link"
        size="sm"
        className="admin-groups__archive"
        disabled={busy !== null}
        aria-label={t('adminGrupos.arquivarDe', { name: group.name })}
        onClick={() => setArchiving(group)}
      >
        {t('adminGrupos.arquivar')}
      </Button>
    </div>
  )

  return (
    <div className="groups">
      <header className="groups__header">
        <div className="groups__heading">
          <h1 className="groups__title">{t('adminGrupos.titulo')}</h1>
          <p className="groups__subtitle">{t('adminGrupos.subtitulo')}</p>
        </div>
        <Link to="/admin/grupos/novo" className="btn btn--primary btn--md">
          {t('adminGrupos.novo')}
        </Link>
      </header>

      <div className="groups__filters">
        <SearchField
          className="groups__search"
          label={t('adminGrupos.pesquisar')}
          placeholder={t('adminGrupos.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="groups__chips" role="group" aria-label={t('adminGrupos.filtrarTipo')}>
          {GROUP_FILTERS.map((filter) => (
            <Chip key={filter.value} active={type === filter.value} onClick={() => updateParams({ tipo: filter.value })}>
              {filter.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="admin-groups__layout">
        <section aria-label={t('adminGrupos.ativos')} className="admin-groups__main">
          <p className="sr-only" role="status">
            {tc(groups.length, 'adminGrupos.encontrados.um', 'adminGrupos.encontrados.varios')}
          </p>
          {groups.length === 0 ? (
            <div className="groups__empty-state">
              <p className="groups__empty">
                {query
                  ? type !== 'todos'
                    ? t('adminGrupos.vazioPesquisaTipo', { query, type: activeFilter?.label ?? '' })
                    : t('adminGrupos.vazioPesquisa', { query })
                  : t('adminGrupos.vazioTipo', { type: activeFilter?.label.toLowerCase() ?? '' })}
              </p>
              <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
                {t('adminGrupos.limparFiltros')}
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
            {t('adminGrupos.pedidos', { count: requests.length })}
          </h2>
          {requests.length === 0 ? (
            <p className="groups__empty">{t('adminGrupos.semPedidos')}</p>
          ) : (
            <ul className="admin-groups__request-list">
              {requests.map((request) => (
                <li key={request.id} className="admin-groups__request">
                  <div className="admin-groups__request-text">
                    <span className="admin-groups__request-name">{request.group.name}</span>
                    <span className="admin-groups__request-meta">{request.requester}</span>
                    {request.kind === 'permissao' && (
                      <span className="admin-groups__request-meta">{t('adminGrupos.incluiPermissao')}</span>
                    )}
                  </div>
                  <div className="admin-groups__request-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy !== null}
                      aria-label={t('adminGrupos.recusarDe', { name: request.group.name })}
                      onClick={() => setRefusing(request)}
                    >
                      {t('adminGrupos.recusar')}
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy !== null}
                      aria-label={t('adminGrupos.aprovarDe', { name: request.group.name })}
                      onClick={() => approve(request)}
                    >
                      {t('adminGrupos.aprovar')}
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
