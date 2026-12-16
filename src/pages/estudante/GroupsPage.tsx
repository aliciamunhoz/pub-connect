import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import GroupCard from '../../components/groups/GroupCard'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aderirGrupo } from '../../data/estudante'
import { GROUP_FILTERS, estadoNoGrupo, filtrarGrupos, gruposVisiveis, isGroupFilter } from '../../data/grupos'
import { isOwnGroup } from '../../data/gruposOrganizador'
import type { GroupFilter } from '../../data/grupos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { linkTargetPath, organizerGroupPath } from '../../routeTable'
import type { Group } from '../../types'
import './GroupsPage.css'

/** Lista de grupos com pesquisa, filtros e adesão. */
function GroupsPage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('adminGrupos.titulo'))
  const toast = useToast()
  const { user } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)

  // Filtros vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const type: GroupFilter = isGroupFilter(typeParam) ? typeParam : 'todos'
  const query = params.get('q') ?? ''
  // A mesma página serve organizadores e administradores, com o separador "Os meus grupos".
  const staff = user?.role === 'organizador' || user?.role === 'admin'
  const mine = staff && params.get('separador') === 'meus'

  const updateParams = (next: { tipo?: GroupFilter; q?: string; meus?: boolean }) => {
    const merged = new URLSearchParams(params)
    const nextType = next.tipo ?? type
    const nextQuery = next.q ?? query
    // Escolher um tipo sai de "Os meus grupos".
    const nextMine = next.meus ?? (next.tipo ? false : mine)
    if (nextType === 'todos') merged.delete('tipo')
    else merged.set('tipo', nextType)
    if (nextMine) merged.set('separador', 'meus')
    else merged.delete('separador')
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="groups__empty">{t('adminGrupos.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="groups__empty">{t('comum.aCarregar')}</p>

  // Grupos geridos ou pedidos pelo utilizador, incluindo pendentes e rascunhos.
  const ownGroups = staff
    ? db.groups.filter((group) => ['ativo', 'pendente', 'rascunho'].includes(group.status) && isOwnGroup(user, group))
    : []
  const groups = filtrarGrupos(mine ? ownGroups : gruposVisiveis(db), mine ? 'todos' : type, query)
  const groupHref = (group: Group) => {
    // Um rascunho abre o formulário de criação para continuar; um pendente não tem link.
    if (group.status === 'rascunho') return `/organizador/grupos/novo?rascunho=${encodeURIComponent(group.id)}`
    if (group.status !== 'ativo') return undefined
    return linkTargetPath(user.role, { type: 'group', id: group.id })
  }
  const activeFilter = GROUP_FILTERS.find((item) => item.value === type)

  const join = async (group: Group) => {
    setBusy(group.id)
    try {
      const { result } = await aderirGrupo(user.id, group.id)
      if (result === 'membro') toast.success(t('grupos.aderiste', { name: group.name }))
      else toast.info(t('grupos.pedidoEnviado', { name: group.name }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('grupos.erroAderir'))
    } finally {
      setBusy(null)
    }
  }

  const renderStaffAction = (group: Group) => {
    if (group.status === 'pendente') return <Badge tone="warning">{t('grupos.emAprovacao')}</Badge>
    if (group.status === 'rascunho') {
      return (
        <Link to={groupHref(group) ?? ''} className="btn btn--secondary btn--sm" aria-label={t('grupos.continuarDe', { name: group.name })}>
          {t('grupos.continuar')}
        </Link>
      )
    }
    if (isOwnGroup(user, group)) {
      return (
        <Link to={organizerGroupPath(group.id, 'gerir')} className="btn btn--primary btn--sm" aria-label={t('grupos.gerirDe', { name: group.name })}>
          {t('grupos.gerir')}
        </Link>
      )
    }
    return (
      <Link to={groupHref(group) ?? ''} className="btn btn--secondary btn--sm" aria-label={t('grupos.verGrupoDe', { name: group.name })}>
        {t('grupos.verGrupo')}
      </Link>
    )
  }

  const renderAction = (group: Group) => {
    // Staff vê ações de gestão; estudantes veem o estado de adesão ou o botão para aderir.
    if (staff) return renderStaffAction(group)
    const membership = estadoNoGrupo(group, user.id)
    if (membership === 'membro') return <Badge tone="success">{t('grupos.membro')}</Badge>
    if (membership === 'pedido') return <Badge tone="warning">{t('grupos.pedidoEnviadoBadge')}</Badge>
    return (
      <Button
        size="sm"
        disabled={busy === group.id}
        aria-label={t(group.access === 'livre' ? 'grupos.aderirA' : 'grupos.pedirAdesao', { name: group.name })}
        onClick={() => join(group)}
      >
        {t('grupos.aderir')}
      </Button>
    )
  }

  return (
    <div className="groups">
      <header className="groups__header">
        <div className="groups__heading">
          <h1 className="groups__title">{t('adminGrupos.titulo')}</h1>
          <p className="groups__subtitle">
            {staff ? t('adminGrupos.subtitulo') : t('grupos.subtituloEstudante')}
          </p>
        </div>
        {staff && user.role === 'organizador' && (
          <Link to="/organizador/grupos/novo" className="btn btn--primary btn--md">
            {t('grupos.criarEstudo')}
          </Link>
        )}
      </header>

      <div className="groups__filters">
        <SearchField
          className="groups__search"
          label={t('adminGrupos.pesquisar')}
          placeholder={t('grupos.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="groups__chips" role="group" aria-label={t('adminGrupos.filtrarTipo')}>
          {GROUP_FILTERS.map((filter) => (
            <Chip
              key={filter.value}
              active={!mine && type === filter.value}
              onClick={() => updateParams({ tipo: filter.value, meus: false })}
            >
              {filter.label}
            </Chip>
          ))}
          {staff && ownGroups.length > 0 && (
            <Chip active={mine} onClick={() => updateParams({ tipo: 'todos', meus: true })}>
              {t('grupos.meus', { count: ownGroups.length })}
            </Chip>
          )}
        </div>
      </div>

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
              : t('grupos.vazioTipo', { type: activeFilter?.label.toLowerCase() ?? '' })}
          </p>
          <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
            {t('adminGrupos.limparFiltros')}
          </Button>
        </div>
      ) : (
        <ul className="groups__grid">
          {groups.map((group) => (
            <li key={group.id}>
              <GroupCard group={group} href={groupHref(group)} action={renderAction(group)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default GroupsPage
