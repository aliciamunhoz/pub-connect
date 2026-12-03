import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import GroupCard from '../../components/groups/GroupCard'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aderirGrupo } from '../../data/estudante'
import { GROUP_FILTERS, estadoNoGrupo, filtrarGrupos, gruposVisiveis, isGroupFilter } from '../../data/grupos'
import type { GroupFilter } from '../../data/grupos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { studentGroupPath } from '../../routeTable'
import type { Group } from '../../types'
import './GroupsPage.css'

function GroupsPage() {
  useDocumentTitle('Grupos e Comunidades')
  const toast = useToast()
  const { user } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)

  const typeParam = params.get('tipo')
  const type: GroupFilter = isGroupFilter(typeParam) ? typeParam : 'todos'
  const query = params.get('q') ?? ''

  const updateParams = (next: { tipo?: GroupFilter; q?: string }) => {
    const merged = new URLSearchParams(params)
    const nextType = next.tipo ?? type
    const nextQuery = next.q ?? query
    if (nextType === 'todos') merged.delete('tipo')
    else merged.set('tipo', nextType)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  if (error) return <p className="groups__empty">Não foi possível carregar os grupos: {error}</p>
  if (!db || !user) return <p className="groups__empty">A carregar…</p>

  const groups = filtrarGrupos(gruposVisiveis(db), type, query)
  const activeFilter = GROUP_FILTERS.find((item) => item.value === type)

  const join = async (group: Group) => {
    setBusy(group.id)
    try {
      const { result } = await aderirGrupo(user.id, group.id)
      if (result === 'membro') toast.success(`Aderiste a “${group.name}”`)
      else toast.info(`Pedido de adesão enviado a “${group.name}”`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível aderir ao grupo.')
    } finally {
      setBusy(null)
    }
  }

  const renderAction = (group: Group) => {
    const membership = estadoNoGrupo(group, user.id)
    if (membership === 'membro') return <Badge tone="success">Membro</Badge>
    if (membership === 'pedido') return <Badge tone="warning">Pedido enviado</Badge>
    return (
      <Button
        size="sm"
        disabled={busy === group.id}
        aria-label={`${group.access === 'livre' ? 'Aderir a' : 'Pedir adesão a'} ${group.name}`}
        onClick={() => join(group)}
      >
        Aderir
      </Button>
    )
  }

  return (
    <div className="groups">
      <header className="groups__header">
        <h1 className="groups__title">Grupos e Comunidades</h1>
        <p className="groups__subtitle">Encontra grupos de estudo, núcleos, associações e clubes</p>
      </header>

      <div className="groups__filters">
        <SearchField
          className="groups__search"
          label="Pesquisar grupos"
          placeholder="Pesquisar grupos… ex.: cálculo"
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

      <p className="sr-only" role="status">
        {groups.length === 1 ? '1 grupo encontrado' : `${groups.length} grupos encontrados`}
      </p>

      {groups.length === 0 ? (
        <div className="groups__empty-state">
          <p className="groups__empty">
            {query
              ? `Nenhum grupo corresponde a “${query}”${type !== 'todos' ? ` em ${activeFilter?.label}` : ''}.`
              : `Ainda não há ${activeFilter?.label.toLowerCase()} disponíveis.`}
          </p>
          <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
            Limpar filtros
          </Button>
        </div>
      ) : (
        <ul className="groups__grid">
          {groups.map((group) => (
            <li key={group.id}>
              <GroupCard group={group} href={studentGroupPath(group.id)} action={renderAction(group)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default GroupsPage
