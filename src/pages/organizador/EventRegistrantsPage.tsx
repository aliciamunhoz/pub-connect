import { useState } from 'react'
import { Download } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import type { BadgeTone } from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import KpiCard from '../../components/ui/KpiCard'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventLocationName } from '../../data/agenda'
import {
  FILTROS_INSCRITOS,
  contagemDoEvento,
  contarFiltros,
  filtrarInscritos,
  inscritosCsv,
  inscritosDoEvento,
  isFiltroInscritos,
  promoverInscricao,
  removerInscricao,
} from '../../data/eventosNucleo'
import type { FiltroInscritos, Inscrito } from '../../data/eventosNucleo'
import { grupoGerido } from '../../data/nucleo'
import { registarPresencas } from '../../data/organizador'
import { cursoLabel } from '../../data/participantes'
import { slugify } from '../../data/utils'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerGroupPath } from '../../routeTable'
import { formatDate, formatShortDate, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './EditGroupPage.css'
import './EventRegistrantsPage.css'

/** Rótulo e cor de cada estado na lista de inscritos. */
const ESTADOS: Record<Inscrito['estado'], { label: string; tone: BadgeTone }> = {
  confirmado: { label: 'Confirmado', tone: 'success' },
  'check-in': { label: 'Check-in feito', tone: 'info' },
  'lista-espera': { label: 'Lista de espera', tone: 'warning' },
  pendente: { label: 'Por validar', tone: 'warning' },
}

/** Inscritos de um evento de grupo: filtros, pesquisa, remoção, promoção da lista de espera e CSV. */
function EventRegistrantsPage() {
  const { groupId = '', eventId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const group = db && user ? grupoGerido(db, user, groupId) : null
  // O evento tem de pertencer a um grupo gerido pelo utilizador.
  const event = group && db && group.eventIds.includes(eventId) ? (db.events.find((item) => item.id === eventId) ?? null) : null
  useDocumentTitle(event ? `Inscritos · ${event.title}` : 'Inscritos do evento')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="registrants__muted">Não foi possível carregar os inscritos: {error}</p>
  if (!db || !user) return <p className="registrants__muted">A carregar…</p>
  if (!group || !event || event.status === 'rascunho') return <NotFoundPage />

  // Filtro e pesquisa vêm do URL.
  const filterParam = params.get('filtro')
  const filter: FiltroInscritos = isFiltroInscritos(filterParam) ? filterParam : 'todos'
  const query = params.get('q') ?? ''
  const all = inscritosDoEvento(db, event.id)
  const rows = filtrarInscritos(all, filter, query)
  const counts = contarFiltros(all)
  const totals = contagemDoEvento(db, event.id)
  const taken = totals.confirmados + totals.pendentes
  // Vagas livres contam confirmados e pendentes; `null` = sem limite.
  const free = event.capacity === null ? null : Math.max(0, event.capacity - taken)
  const back = organizerGroupPath(group.id, 'gerir')
  // Só eventos publicados ou concluídos permitem mexer nas inscrições.
  const editable = event.status === 'publicado' || event.status === 'concluido'

  const updateParams = (next: { filtro?: FiltroInscritos; q?: string }) => {
    const merged = new URLSearchParams(params)
    const nextFilter = next.filtro ?? filter
    const nextQuery = next.q ?? query
    if (nextFilter === 'todos') merged.delete('filtro')
    else merged.set('filtro', nextFilter)
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    setParams(merged, { replace: true })
  }

  const run = async (row: Inscrito, action: () => Promise<unknown>, message: string, undo?: () => Promise<unknown>) => {
    setBusy(row.registration.id)
    try {
      await action()
      // Ações reversíveis mostram um toast com "Desfazer".
      if (undo) {
        toast.show(message, {
          tone: 'success',
          duration: 6000,
          action: {
            label: 'Desfazer',
            onClick: () => {
              undo().catch((err: unknown) =>
                toast.info(err instanceof Error ? err.message : 'Não foi possível desfazer.'),
              )
            },
          },
        })
      } else {
        toast.success(message)
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível concluir a ação.')
    } finally {
      setBusy(null)
    }
  }

  const exportCsv = () => {
    // Exporta todos os inscritos (ignora o filtro) para CSV.
    const blob = new Blob([inscritosCsv(all)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `inscritos-${slugify(event.title)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(all.length === 1 ? 'Lista exportada com 1 inscrito' : `Lista exportada com ${all.length} inscritos`)
  }

  const renderActions = (row: Inscrito) => {
    const id = row.registration.id
    const name = row.user.name
    // Bloqueia as ações da linha enquanto uma está a decorrer.
    const disabled = busy === id || !editable
    const remove = (
      <button
        type="button"
        className="registrants__link registrants__link--danger"
        disabled={disabled || row.registration.certificate?.status === 'valido'}
        aria-label={`Remover ${name}`}
        onClick={() => run(row, () => removerInscricao(user.id, id), `Inscrição de ${name} removida`)}
      >
        Remover
      </button>
    )

    // As ações disponíveis dependem do estado da inscrição.
    if (row.estado === 'check-in') {
      return (
        <button
          type="button"
          className="registrants__link"
          disabled={disabled || row.registration.certificate?.status === 'valido'}
          aria-label={`Anular presença de ${name}`}
          onClick={() =>
            run(
              row,
              () => registarPresencas(user.id, event.id, [id], false),
              `Presença de ${name} anulada`,
              () => registarPresencas(user.id, event.id, [id], true),
            )
          }
        >
          Anular presença
        </button>
      )
    }
    if (row.estado === 'lista-espera') {
      return (
        <>
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled || free === 0}
            aria-label={`Promover ${name} a inscrito`}
            onClick={() => run(row, () => promoverInscricao(user.id, id), `${name} passou a inscrito`)}
          >
            Promover a inscrito
          </Button>
          {remove}
        </>
      )
    }
    if (row.estado === 'pendente') {
      return (
        <>
          <Link to={`/organizador/eventos/${encodeURIComponent(event.id)}/participantes`} className="btn btn--secondary btn--sm">
            Validar
          </Link>
          {remove}
        </>
      )
    }
    return (
      <>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          aria-label={`Marcar presença de ${name}`}
          onClick={() =>
            run(
              row,
              () => registarPresencas(user.id, event.id, [id], true),
              `Presença de ${name} registada`,
              () => registarPresencas(user.id, event.id, [id], false),
            )
          }
        >
          Marcar presença
        </Button>
        {remove}
      </>
    )
  }

  const columns: TableColumn<Inscrito>[] = [
    {
      key: 'estudante',
      header: 'Estudante',
      render: ({ user: student }) => (
        <span className="registrants__person">
          <span className="registrants__avatar" aria-hidden="true">
            {student.initials}
          </span>
          <span className="registrants__person-text">
            <span className="registrants__name">{student.name}</span>
            <span className="registrants__email">{student.email}</span>
          </span>
        </span>
      ),
    },
    { key: 'curso', header: 'Curso', render: ({ user: student }) => cursoLabel(student) },
    {
      key: 'inscricao',
      header: 'Inscrição',
      render: ({ registration }) => joinMeta(formatShortDate(registration.registeredAt), formatTime(registration.registeredAt)),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: ({ estado }) => <Badge tone={ESTADOS[estado].tone}>{ESTADOS[estado].label}</Badge>,
    },
    {
      key: 'acoes',
      header: 'Ações',
      render: (row) => <span className="registrants__actions">{renderActions(row)}</span>,
    },
  ]

  return (
    <div className="registrants">
      <Link to={`${back}?separador=eventos`} className="group-settings__back">
        ← Voltar a {group.name}
      </Link>

      <header className="registrants__header">
        <div className="registrants__heading">
          <h1 className="registrants__title">Inscritos — {event.title}</h1>
          <p className="registrants__muted">
            {joinMeta(formatDate(event.date), formatTime(event.date), eventLocationName(db, event), 'gestão rápida de presenças')}
          </p>
        </div>
        <Button variant="secondary" disabled={all.length === 0} onClick={exportCsv}>
          <Download size={16} strokeWidth={2.25} aria-hidden="true" />
          Exportar CSV
        </Button>
      </header>

      <div className="registrants__kpis">
        <KpiCard
          label="Inscritos confirmados"
          value={event.capacity === null ? taken : `${taken} / ${event.capacity}`}
          note={event.capacity === null ? 'entrada livre' : 'vagas preenchidas'}
        />
        <KpiCard label="Presenças validadas" value={totals.presencas} note="check-ins feitos" />
        <KpiCard label="Vagas disponíveis" value={free ?? '—'} note={free === null ? 'sem limite' : 'lugares livres'} />
      </div>

      <div className="registrants__filters">
        <SearchField
          className="registrants__search"
          label="Pesquisar inscritos"
          placeholder="Pesquisar por nome, email ou n.º de estudante…"
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="registrants__chips" role="group" aria-label="Filtrar inscritos">
          {FILTROS_INSCRITOS.map((item) => (
            <Chip key={item.value} active={filter === item.value} onClick={() => updateParams({ filtro: item.value })}>
              {item.label} ({counts[item.value]})
            </Chip>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status">
        {rows.length === 1 ? '1 inscrito na lista' : `${rows.length} inscritos na lista`}
      </p>

      <Table
        caption={`Inscritos em ${event.title}`}
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.registration.id}
        emptyMessage={
          query || filter !== 'todos' ? 'Nenhum inscrito corresponde aos filtros.' : 'Ainda não há inscritos neste evento.'
        }
      />
    </div>
  )
}

export default EventRegistrantsPage
