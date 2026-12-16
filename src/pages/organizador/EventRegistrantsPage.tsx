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
import { useLanguage } from '../../context/useLanguage'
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
import type { MessageKey } from '../../i18n/translate'
import NotFoundPage from '../NotFoundPage'
import './EditGroupPage.css'
import './EventRegistrantsPage.css'

/** Rótulo e cor de cada estado na lista de inscritos. */
const ESTADOS: Record<Inscrito['estado'], { label: MessageKey; tone: BadgeTone }> = {
  // `label` é uma chave de tradução, lida na renderização.
  confirmado: { label: 'inscritos.confirmado', tone: 'success' },
  'check-in': { label: 'inscritos.checkin', tone: 'info' },
  'lista-espera': { label: 'inscritos.espera', tone: 'warning' },
  pendente: { label: 'inscritos.porValidar', tone: 'warning' },
}

/** Inscritos de um evento de grupo: filtros, pesquisa, remoção, promoção da lista de espera e CSV. */
function EventRegistrantsPage() {
  const { groupId = '', eventId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const { t, tc } = useLanguage()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const group = db && user ? grupoGerido(db, user, groupId) : null
  // O evento tem de pertencer a um grupo gerido pelo utilizador.
  const event = group && db && group.eventIds.includes(eventId) ? (db.events.find((item) => item.id === eventId) ?? null) : null
  useDocumentTitle(event ? t('inscritosPag.tituloPagina', { title: event.title }) : t('inscritosPag.tituloEvento'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="registrants__muted">{t('inscritosPag.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="registrants__muted">{t('comum.aCarregar')}</p>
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
            label: t('gerirGrupo.desfazer'),
            onClick: () => {
              undo().catch((err: unknown) =>
                toast.info(err instanceof Error ? err.message : t('gerirGrupo.erroDesfazer')),
              )
            },
          },
        })
      } else {
        toast.success(message)
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('comum.erroAcao'))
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
    link.download = `${t('inscritosPag.ficheiro')}-${slugify(event.title)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(tc(all.length, 'inscritosPag.exportada.um', 'inscritosPag.exportada.varios'))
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
        aria-label={t('inscritosPag.removerDe', { name })}
        onClick={() => run(row, () => removerInscricao(user.id, id), t('inscritosPag.removida', { name }))}
      >
        {t('capa.remover')}
      </button>
    )

    // As ações disponíveis dependem do estado da inscrição.
    if (row.estado === 'check-in') {
      return (
        <button
          type="button"
          className="registrants__link"
          disabled={disabled || row.registration.certificate?.status === 'valido'}
          aria-label={t('inscritosPag.anularDe', { name })}
          onClick={() =>
            run(
              row,
              () => registarPresencas(user.id, event.id, [id], false),
              t('inscritosPag.presencaAnulada', { name }),
              () => registarPresencas(user.id, event.id, [id], true),
            )
          }
        >
          {t('inscritosPag.anular')}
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
            aria-label={t('inscritosPag.promoverDe', { name })}
            onClick={() => run(row, () => promoverInscricao(user.id, id), t('inscritosPag.promovido', { name }))}
          >
            {t('inscritosPag.promover')}
          </Button>
          {remove}
        </>
      )
    }
    if (row.estado === 'pendente') {
      return (
        <>
          <Link to={`/organizador/eventos/${encodeURIComponent(event.id)}/participantes`} className="btn btn--secondary btn--sm">
            {t('inscritosPag.validar')}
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
          aria-label={t('inscritosPag.marcarDe', { name })}
          onClick={() =>
            run(
              row,
              () => registarPresencas(user.id, event.id, [id], true),
              t('inscritosPag.presencaRegistada', { name }),
              () => registarPresencas(user.id, event.id, [id], false),
            )
          }
        >
          {t('inscritosPag.marcar')}
        </Button>
        {remove}
      </>
    )
  }

  const columns: TableColumn<Inscrito>[] = [
    {
      key: 'estudante',
      header: t('inscritosPag.colEstudante'),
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
    { key: 'curso', header: t('exportar.colCurso'), render: ({ user: student }) => cursoLabel(student) },
    {
      key: 'inscricao',
      header: t('inscritosPag.colInscricao'),
      render: ({ registration }) => joinMeta(formatShortDate(registration.registeredAt), formatTime(registration.registeredAt)),
    },
    {
      key: 'estado',
      header: t('adminEventos.colEstado'),
      render: ({ estado }) => <Badge tone={ESTADOS[estado].tone}>{t(ESTADOS[estado].label)}</Badge>,
    },
    {
      key: 'acoes',
      header: t('comum.acoes'),
      render: (row) => <span className="registrants__actions">{renderActions(row)}</span>,
    },
  ]

  return (
    <div className="registrants">
      <Link to={`${back}?separador=eventos`} className="group-settings__back">
        {t('definicoes.voltar', { name: group.name })}
      </Link>

      <header className="registrants__header">
        <div className="registrants__heading">
          <h1 className="registrants__title">{t('inscritosPag.titulo', { title: event.title })}</h1>
          <p className="registrants__muted">
            {joinMeta(formatDate(event.date), formatTime(event.date), eventLocationName(db, event), t('inscritosPag.gestaoRapida'))}
          </p>
        </div>
        <Button variant="secondary" disabled={all.length === 0} onClick={exportCsv}>
          <Download size={16} strokeWidth={2.25} aria-hidden="true" />
          {t('inscritosPag.exportarCsv')}
        </Button>
      </header>

      <div className="registrants__kpis">
        <KpiCard
          label={t('inscritosPag.kpiConfirmados')}
          value={event.capacity === null ? taken : `${taken} / ${event.capacity}`}
          note={event.capacity === null ? t('inscritosPag.entradaLivre') : t('inscritosPag.vagasPreenchidas')}
        />
        <KpiCard label={t('inscritosPag.kpiPresencas')} value={totals.presencas} note={t('inscritosPag.checkinsFeitos')} />
        <KpiCard
          label={t('inscritosPag.kpiVagas')}
          value={free ?? '—'}
          note={free === null ? t('inscritosPag.semLimite') : t('inscritosPag.lugaresLivres')}
        />
      </div>

      <div className="registrants__filters">
        <SearchField
          className="registrants__search"
          label={t('inscritosPag.pesquisar')}
          placeholder={t('inscritosPag.pesquisarPlaceholder')}
          value={query}
          onValueChange={(value) => updateParams({ q: value })}
        />
        <div className="registrants__chips" role="group" aria-label={t('inscritosPag.filtrar')}>
          {FILTROS_INSCRITOS.map((item) => (
            <Chip key={item.value} active={filter === item.value} onClick={() => updateParams({ filtro: item.value })}>
              {item.label} ({counts[item.value]})
            </Chip>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status">
        {tc(rows.length, 'inscritosPag.naLista.um', 'inscritosPag.naLista.varios')}
      </p>

      <Table
        caption={t('inscritosPag.legenda', { title: event.title })}
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.registration.id}
        emptyMessage={
          query || filter !== 'todos' ? t('inscritosPag.vazioFiltros') : t('inscritosPag.vazio')
        }
      />
    </div>
  )
}

export default EventRegistrantsPage
