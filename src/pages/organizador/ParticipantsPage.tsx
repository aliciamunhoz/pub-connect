import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import ExportParticipantsModal from '../../components/events/ExportParticipantsModal'
import Badge from '../../components/ui/Badge'
import type { BadgeTone } from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Checkbox from '../../components/ui/Checkbox'
import KpiCard from '../../components/ui/KpiCard'
import Modal from '../../components/ui/Modal'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import Tabs from '../../components/ui/Tabs'
import Textarea from '../../components/ui/Textarea'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventLocationName } from '../../data/agenda'
import { FORMATOS_EXPORTACAO, ficheiroExportacao } from '../../data/exportarParticipantes'
import type { ColunaExportacao, FormatoExportacao } from '../../data/exportarParticipantes'
import { desfazerDecisao, recusarInscricoes, registarPresencas, validarInscricoes } from '../../data/organizador'
import type { DecisaoInscricoes } from '../../data/organizador'
import {
  SEPARADORES_PARTICIPANTES,
  cursoLabel,
  eventoGerido,
  isSeparadorParticipantes,
  nomesSelecionados,
  participantesDoEvento,
} from '../../data/participantes'
import type { Participante, SeparadorParticipantes } from '../../data/participantes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerManagePath } from '../../routeTable'
import type { RegistrationStatus } from '../../types'
import { downloadBlob } from '../../utils/exportFiles'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './ParticipantsPage.css'

/** Validação ou recusa em lote à espera de confirmação. */
type Decision = { action: 'validar' | 'recusar'; ids: string[] }

/** Badge do estado da inscrição. */
const STATUS_BADGE: Partial<Record<RegistrationStatus, { label: string; tone: BadgeTone }>> = {
  pendente: { label: 'Pendente', tone: 'warning' },
  confirmada: { label: 'Confirmado', tone: 'success' },
  'lista-espera': { label: 'Lista de espera', tone: 'info' },
}

/** Mensagem de lista vazia em cada separador. */
const EMPTY: Record<SeparadorParticipantes, string> = {
  'por-validar': 'Não há inscrições por validar.',
  confirmados: 'Ainda não há inscrições confirmadas.',
  presencas: 'Ainda não há inscrições confirmadas para registar presença.',
  'lista-espera': 'A lista de espera está vazia.',
}

/** Colunas comuns a todos os separadores. */
const baseColumns: TableColumn<Participante>[] = [
  { key: 'nome', header: 'Nome', emphasis: true, render: ({ user }) => user.name },
  { key: 'curso', header: 'Curso', render: ({ user }) => cursoLabel(user) },
  {
    key: 'data',
    header: 'Data de inscrição',
    render: ({ registration }) => (
      <span className="participants__nowrap">
        {joinMeta(formatDate(registration.registeredAt), formatTime(registration.registeredAt))}
      </span>
    ),
  },
  {
    key: 'estado',
    header: 'Estado',
    render: ({ registration }) => {
      const badge = STATUS_BADGE[registration.status]
      return badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null
    },
  },
]

/** Colunas do separador de presenças. */
const presenceColumns: TableColumn<Participante>[] = [
  baseColumns[0],
  baseColumns[1],
  {
    key: 'checkin',
    header: 'Check-in',
    render: ({ registration }) =>
      registration.checkInAt ? (
        <span className="participants__nowrap">
          {joinMeta(formatDate(registration.checkInAt), formatTime(registration.checkInAt))}
        </span>
      ) : (
        '—'
      ),
  },
  {
    key: 'presenca',
    header: 'Estado',
    render: ({ registration }) =>
      registration.certificate?.status === 'valido' ? (
        <Badge tone="accent">Certificado emitido</Badge>
      ) : registration.attendance === 'presente' ? (
        <Badge tone="success">Presente</Badge>
      ) : (
        <Badge tone="info">Por registar</Badge>
      ),
  },
]

/** Escolhe o texto no singular ou no plural. */
function plural(count: number, one: string, many: string) {
  // `{n}` é substituído pelo número no plural.
  return count === 1 ? one : many.replace('{n}', String(count))
}

/** Gestão de participantes: validar ou recusar inscrições, registar presenças e exportar. */
function ParticipantsPage() {
  const { eventId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [selected, setSelected] = useState<string[]>([])
  const [decision, setDecision] = useState<Decision | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)

  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const event = db && user ? eventoGerido(db, user, eventId) : null
  useDocumentTitle(event ? `Gerir participantes · ${event.title}` : 'Gerir participantes')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="participants__muted">Não foi possível carregar os participantes: {error}</p>
  if (!db || !user) return <p className="participants__muted">A carregar…</p>
  if (!event) return <NotFoundPage />

  const { porValidar, confirmados, listaEspera } = participantesDoEvento(db, event.id)
  const pendingIds = porValidar.map((row) => row.registration.id)
  // A exportação inclui todas as inscrições ativas, não só o separador aberto.
  const exportRows = [...porValidar, ...confirmados, ...listaEspera]

  const exportList = (formato: FormatoExportacao, colunas: ColunaExportacao[]) => {
    try {
      // Gera o ficheiro no formato e com as colunas escolhidas e descarrega-o.
      const { blob, filename } = ficheiroExportacao(event, exportRows, formato, colunas)
      downloadBlob(blob, filename)
      setExporting(false)
      const label = FORMATOS_EXPORTACAO.find((option) => option.value === formato)?.short ?? formato
      toast.success(
        plural(exportRows.length, `Lista exportada em ${label} com 1 participante`, `Lista exportada em ${label} com {n} participantes`),
      )
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível exportar a lista.')
    }
  }
  const presentCount = confirmados.filter((row) => row.registration.attendance === 'presente').length
  const tabParam = params.get('separador')
  const tab: SeparadorParticipantes = isSeparadorParticipantes(tabParam) ? tabParam : 'por-validar'
  // Nas presenças só se podem selecionar os confirmados ainda sem presença registada.
  const unmarkedIds = confirmados
    .filter((row) => row.registration.attendance !== 'presente')
    .map((row) => row.registration.id)
  const selectableIds = tab === 'por-validar' ? pendingIds : tab === 'presencas' ? unmarkedIds : []
  // Ignora seleções que deixaram de estar visíveis (ex.: já validadas).
  const selection = selected.filter((id) => selectableIds.includes(id))
  const allSelected = selectableIds.length > 0 && selection.length === selectableIds.length
  const counts: Partial<Record<SeparadorParticipantes, number>> = {
    'por-validar': porValidar.length,
    confirmados: confirmados.length,
    'lista-espera': listaEspera.length,
  }
  const rowsByTab: Record<SeparadorParticipantes, Participante[]> = {
    'por-validar': porValidar,
    confirmados,
    presencas: confirmados,
    'lista-espera': listaEspera,
  }

  const changeTab = (value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'por-validar') next.delete('separador')
    else next.set('separador', value)
    setParams(next, { replace: true })
    // Mudar de separador limpa a seleção.
    setSelected([])
  }

  const toggle = (id: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current, id] : current.filter((item) => item !== id)))

  const open = (action: Decision['action'], ids: string[]) => {
    setReason('')
    setDecision({ action, ids })
  }

  const undo = async (result: DecisaoInscricoes) => {
    try {
      // Repõe as inscrições como estavam antes de validar ou recusar.
      await desfazerDecisao(user.id, result)
      toast.info('Ação desfeita. As inscrições voltaram a "Por validar".')
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível desfazer.')
    }
  }

  const confirm = async () => {
    if (!decision) return
    // Nomes guardados antes da ação, para a mensagem do toast.
    const names = nomesSelecionados(porValidar, decision.ids)
    setBusy(true)
    try {
      const result =
        decision.action === 'validar'
          ? await validarInscricoes(user.id, decision.ids)
          : await recusarInscricoes(user.id, decision.ids, reason)
      const count = decision.ids.length
      const message =
        decision.action === 'validar'
          ? plural(count, `Inscrição de ${names[0]} validada.`, '{n} inscrições validadas.')
          : plural(
              count,
              `Inscrição de ${names[0]} recusada. O estudante foi notificado.`,
              '{n} inscrições recusadas. Os estudantes foram notificados.',
            )
      setSelected((current) => current.filter((id) => !decision.ids.includes(id)))
      setDecision(null)
      // Toast com "Desfazer" durante 6 segundos.
      toast.show(message, { tone: 'success', duration: 6000, action: { label: 'Desfazer', onClick: () => undo(result) } })
    } catch (err) {
      setDecision(null)
      toast.info(err instanceof Error ? err.message : 'Não foi possível concluir a ação.')
    } finally {
      setBusy(false)
    }
  }

  const markPresence = async (ids: string[], presente: boolean) => {
    const names = nomesSelecionados(confirmados, ids)
    setBusy(true)
    try {
      const count = await registarPresencas(user.id, event.id, ids, presente)
      setSelected((current) => current.filter((id) => !ids.includes(id)))
      // Registar presença permite desfazer; anular é só informativo.
      if (presente) {
        toast.show(plural(count, `Presença de ${names[0]} registada.`, '{n} presenças registadas.'), {
          tone: 'success',
          duration: 6000,
          action: { label: 'Desfazer', onClick: () => markPresence(ids, false) },
        })
      } else {
        toast.info(plural(count, `Presença de ${names[0]} anulada.`, '{n} presenças anuladas.'))
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível registar a presença.')
    } finally {
      setBusy(false)
    }
  }

  const selectionColumn: TableColumn<Participante> = {
    key: 'selecionar',
    header: <span className="sr-only">Selecionar</span>,
    width: 40,
    render: ({ registration, user: student }) =>
      selectableIds.includes(registration.id) ? (
        <Checkbox
          checked={selection.includes(registration.id)}
          aria-label={`Selecionar ${student.name}`}
          onChange={(change) => toggle(registration.id, change.target.checked)}
        />
      ) : null,
  }

  // A coluna de seleção só aparece nos separadores com ações em lote.
  const columns =
    tab === 'por-validar'
      ? [selectionColumn, ...baseColumns]
      : tab === 'presencas'
        ? [selectionColumn, ...presenceColumns]
        : baseColumns
  const decisionNames = decision ? nomesSelecionados(porValidar, decision.ids) : []
  const isBatch = !!decision && decision.ids.length > 1
  const refusing = decision?.action === 'recusar'
  const actionLabel = refusing
    ? isBatch
      ? `Recusar ${decision.ids.length} inscrições`
      : 'Recusar inscrição'
    : isBatch && decision
      ? `Validar ${decision.ids.length} inscrições`
      : 'Validar'

  return (
    <div className="participants">
      <nav className="participants__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/organizador/eventos">Os meus eventos</Link>
          </li>
          <li aria-current="page">{event.title}</li>
        </ol>
      </nav>

      <header className="participants__header">
        <div className="participants__heading">
          <h1 className="participants__title">{event.title}</h1>
          <p className="participants__muted">
            {joinMeta(formatDate(event.date), formatTime(event.date), eventLocationName(db, event))}
          </p>
        </div>
        <div className="participants__actions">
          <Button variant="secondary" onClick={() => setExporting(true)}>
            Exportar lista
          </Button>
          {event.certificate && (
            <Link to={organizerManagePath(event.id, 'certificados')} className="btn btn--secondary btn--md">
              Emitir certificados
            </Link>
          )}
          <Link to={organizerManagePath(event.id, 'editar')} className="btn btn--primary btn--md">
            Editar evento
          </Link>
        </div>
      </header>

      <div className="participants__kpis">
        <KpiCard
          label="Inscritos"
          value={event.registered ?? 0}
          note={event.capacity === null ? 'entrada livre' : `de ${event.capacity} vagas`}
        />
        <KpiCard label="Por validar" value={event.pendingValidation} />
        <KpiCard
          label="Presenças confirmadas"
          value={presentCount}
          note={presentCount > 0 ? `de ${confirmados.length} confirmados` : 'disponível no dia do evento'}
        />
        <KpiCard label="Lista de espera" value={event.waitlist} />
      </div>

      <Tabs
        label="Participantes"
        value={tab}
        onChange={changeTab}
        items={SEPARADORES_PARTICIPANTES.map((item) => ({ ...item, count: counts[item.value] }))}
      >
        {tab === 'por-validar' && porValidar.length > 0 && (
          <div className="participants__toolbar">
            <Checkbox
              label="Selecionar todos"
              checked={allSelected}
              onChange={(change) => setSelected(change.target.checked ? selectableIds : [])}
            />
            <Button size="sm" disabled={selection.length === 0} onClick={() => open('validar', selection)}>
              Validar selecionados ({selection.length})
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={selection.length === 0}
              onClick={() => open('recusar', selection)}
            >
              Recusar selecionados
            </Button>
          </div>
        )}

        {tab === 'presencas' && confirmados.length > 0 && (
          <div className="participants__toolbar">
            <Checkbox
              label="Selecionar todos"
              checked={allSelected}
              disabled={selectableIds.length === 0}
              onChange={(change) => setSelected(change.target.checked ? selectableIds : [])}
            />
            <Button size="sm" disabled={selection.length === 0 || busy} onClick={() => markPresence(selection, true)}>
              Marcar presença (selecionados)
            </Button>
          </div>
        )}

        <Table
          caption={`Participantes · ${SEPARADORES_PARTICIPANTES.find((item) => item.value === tab)?.label}`}
          columns={columns}
          rows={rowsByTab[tab]}
          getRowKey={(row) => row.registration.id}
          emptyMessage={EMPTY[tab]}
          actions={
            tab === 'por-validar'
              ? ({ registration, user: student }) => (
                  <>
                    <Button
                      size="sm"
                      aria-label={`Validar inscrição de ${student.name}`}
                      onClick={() => open('validar', [registration.id])}
                    >
                      Validar
                    </Button>
                    <Button
                      size="sm"
                      variant="link"
                      aria-label={`Recusar inscrição de ${student.name}`}
                      onClick={() => open('recusar', [registration.id])}
                    >
                      Recusar
                    </Button>
                  </>
                )
              : tab === 'presencas'
                ? ({ registration, user: student }) =>
                    registration.certificate?.status === 'valido' ? null : registration.attendance === 'presente' ? (
                      <Button
                        size="sm"
                        variant="link"
                        disabled={busy}
                        aria-label={`Anular presença de ${student.name}`}
                        onClick={() => markPresence([registration.id], false)}
                      >
                        Anular presença
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy}
                        aria-label={`Marcar presença de ${student.name}`}
                        onClick={() => markPresence([registration.id], true)}
                      >
                        Marcar presença
                      </Button>
                    )
                : undefined
          }
        />
      </Tabs>

      <Modal
        open={!!decision}
        onClose={() => setDecision(null)}
        title={refusing ? (isBatch ? actionLabel : 'Recusar inscrição') : isBatch ? actionLabel : 'Validar inscrição'}
        description={
          isBatch
            ? `Vais ${refusing ? 'recusar' : 'validar'} as inscrições selecionadas:`
            : refusing
              ? `Vais recusar a inscrição de ${decisionNames[0]}. Podes indicar o motivo, que será enviado ao estudante.`
              : `Vais validar a inscrição de ${decisionNames[0]} no ${event.title}. O estudante recebe uma notificação.`
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setDecision(null)}>
              Cancelar
            </Button>
            <Button disabled={busy} onClick={confirm}>
              {actionLabel}
            </Button>
          </>
        }
      >
        {isBatch && (
          <ul className="participants__names">
            {decisionNames.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        )}
        {refusing && (
          <Textarea
            label="Motivo (opcional)"
            rows={3}
            placeholder="Ex.: o evento já não tem vagas disponíveis"
            value={reason}
            onChange={(change) => setReason(change.target.value)}
          />
        )}
      </Modal>

      <ExportParticipantsModal
        open={exporting}
        summary={joinMeta(event.title, plural(exportRows.length, '1 participante', '{n} participantes'))}
        onClose={() => setExporting(false)}
        onExport={exportList}
      />
    </div>
  )
}

export default ParticipantsPage
