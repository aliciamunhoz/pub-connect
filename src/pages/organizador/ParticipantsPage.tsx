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
import { useLanguage } from '../../context/useLanguage'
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
import { t } from '../../i18n/translate'
import type { MessageKey } from '../../i18n/translate'
import NotFoundPage from '../NotFoundPage'
import './ParticipantsPage.css'

/** Validação ou recusa em lote à espera de confirmação. */
type Decision = { action: 'validar' | 'recusar'; ids: string[] }

/** Badge do estado da inscrição. */
const STATUS_BADGE: Partial<Record<RegistrationStatus, { label: MessageKey; tone: BadgeTone }>> = {
  // `label` é uma chave de tradução, lida na renderização.
  pendente: { label: 'participantesPag.pendente', tone: 'warning' },
  confirmada: { label: 'inscritos.confirmado', tone: 'success' },
  'lista-espera': { label: 'inscritos.espera', tone: 'info' },
}

/** Mensagem de lista vazia em cada separador. */
const EMPTY: Record<SeparadorParticipantes, MessageKey> = {
  'por-validar': 'participantesPag.vazioPorValidar',
  confirmados: 'participantesPag.vazioConfirmados',
  presencas: 'participantesPag.vazioPresencas',
  'lista-espera': 'participantesPag.vazioEspera',
}

/** Colunas comuns a todos os separadores (função, para os cabeçalhos seguirem o idioma atual). */
function baseColumns(): TableColumn<Participante>[] {
  return [
    { key: 'nome', header: t('exportar.colNome'), emphasis: true, render: ({ user }) => user.name },
    { key: 'curso', header: t('exportar.colCurso'), render: ({ user }) => cursoLabel(user) },
    {
      key: 'data',
      header: t('exportar.colData'),
      render: ({ registration }) => (
        <span className="participants__nowrap">
          {joinMeta(formatDate(registration.registeredAt), formatTime(registration.registeredAt))}
        </span>
      ),
    },
    {
      key: 'estado',
      header: t('adminEventos.colEstado'),
      render: ({ registration }) => {
        const badge = STATUS_BADGE[registration.status]
        return badge ? <Badge tone={badge.tone}>{t(badge.label)}</Badge> : null
      },
    },
  ]
}

/** Colunas do separador de presenças. */
function presenceColumns(): TableColumn<Participante>[] {
  const [nome, curso] = baseColumns()
  return [
    nome,
    curso,
    {
      key: 'checkin',
      header: t('participantesPag.checkin'),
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
      header: t('adminEventos.colEstado'),
      render: ({ registration }) =>
        registration.certificate?.status === 'valido' ? (
          <Badge tone="accent">{t('participantesPag.certificadoEmitido')}</Badge>
        ) : registration.attendance === 'presente' ? (
          <Badge tone="success">{t('participantesPag.presente')}</Badge>
        ) : (
          <Badge tone="info">{t('participantesPag.porRegistar')}</Badge>
        ),
    },
  ]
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
  // `tc` escolhe singular ou plural conforme o número.
  const { t, tc } = useLanguage()

  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const event = db && user ? eventoGerido(db, user, eventId) : null
  useDocumentTitle(event ? t('participantesPag.tituloPagina', { title: event.title }) : t('sugestaoOrganizador.gerirParticipantes'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="participants__muted">{t('participantesPag.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="participants__muted">{t('comum.aCarregar')}</p>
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
        tc(exportRows.length, 'participantesPag.exportada.um', 'participantesPag.exportada.varios', { count: exportRows.length, format: label }),
      )
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('participantesPag.erroExportar'))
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
      toast.info(t('participantesPag.desfeita'))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('gerirGrupo.erroDesfazer'))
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
          ? tc(count, 'participantesPag.validada.um', 'participantesPag.validada.varios', { count, name: names[0] })
          : tc(count, 'participantesPag.recusada.um', 'participantesPag.recusada.varios', { count, name: names[0] })
      setSelected((current) => current.filter((id) => !decision.ids.includes(id)))
      setDecision(null)
      // Toast com "Desfazer" durante 6 segundos.
      toast.show(message, { tone: 'success', duration: 6000, action: { label: t('gerirGrupo.desfazer'), onClick: () => undo(result) } })
    } catch (err) {
      setDecision(null)
      toast.info(err instanceof Error ? err.message : t('comum.erroAcao'))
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
        toast.show(tc(count, 'participantesPag.registada.um', 'participantesPag.registada.varios', { count, name: names[0] }), {
          tone: 'success',
          duration: 6000,
          action: { label: t('gerirGrupo.desfazer'), onClick: () => markPresence(ids, false) },
        })
      } else {
        toast.info(tc(count, 'participantesPag.anulada.um', 'participantesPag.anulada.varios', { count, name: names[0] }))
      }
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('participantesPag.erroPresenca'))
    } finally {
      setBusy(false)
    }
  }

  const selectionColumn: TableColumn<Participante> = {
    key: 'selecionar',
    header: <span className="sr-only">{t('participantesPag.selecionar')}</span>,
    width: 40,
    render: ({ registration, user: student }) =>
      selectableIds.includes(registration.id) ? (
        <Checkbox
          checked={selection.includes(registration.id)}
          aria-label={t('participantesPag.selecionarDe', { name: student.name })}
          onChange={(change) => toggle(registration.id, change.target.checked)}
        />
      ) : null,
  }

  // A coluna de seleção só aparece nos separadores com ações em lote.
  const columns =
    tab === 'por-validar'
      ? [selectionColumn, ...baseColumns()]
      : tab === 'presencas'
        ? [selectionColumn, ...presenceColumns()]
        : baseColumns()
  const decisionNames = decision ? nomesSelecionados(porValidar, decision.ids) : []
  const isBatch = !!decision && decision.ids.length > 1
  const refusing = decision?.action === 'recusar'
  const actionLabel = refusing
    ? isBatch
      ? t('participantesPag.recusarN', { count: decision.ids.length })
      : t('participantesPag.recusarInscricao')
    : isBatch && decision
      ? t('participantesPag.validarN', { count: decision.ids.length })
      : t('inscritosPag.validar')

  return (
    <div className="participants">
      <nav className="participants__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/organizador/eventos">{t('meusEventos.titulo')}</Link>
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
            {t('participantesPag.exportarLista')}
          </Button>
          {event.certificate && (
            <Link to={organizerManagePath(event.id, 'certificados')} className="btn btn--secondary btn--md">
              {t('participantesPag.emitirCertificados')}
            </Link>
          )}
          <Link to={organizerManagePath(event.id, 'editar')} className="btn btn--primary btn--md">
            {t('adminEventos.editarEvento')}
          </Link>
        </div>
      </header>

      <div className="participants__kpis">
        <KpiCard
          label={t('adminEvento.inscritos')}
          value={event.registered ?? 0}
          note={event.capacity === null ? t('inscritosPag.entradaLivre') : t('participantesPag.deVagas', { capacity: event.capacity })}
        />
        <KpiCard label={t('adminEvento.porValidar')} value={event.pendingValidation} />
        <KpiCard
          label={t('participantesPag.presencasConfirmadas')}
          value={presentCount}
          note={presentCount > 0 ? t('participantesPag.deConfirmados', { count: confirmados.length }) : t('participantesPag.noDia')}
        />
        <KpiCard label={t('adminEvento.listaEspera')} value={event.waitlist} />
      </div>

      <Tabs
        label={t('participantesPag.participantes')}
        value={tab}
        onChange={changeTab}
        items={SEPARADORES_PARTICIPANTES.map((item) => ({ value: item.value, label: item.label, count: counts[item.value] }))}
      >
        {tab === 'por-validar' && porValidar.length > 0 && (
          <div className="participants__toolbar">
            <Checkbox
              label={t('participantesPag.selecionarTodos')}
              checked={allSelected}
              onChange={(change) => setSelected(change.target.checked ? selectableIds : [])}
            />
            <Button size="sm" disabled={selection.length === 0} onClick={() => open('validar', selection)}>
              {t('participantesPag.validarSelecionados', { count: selection.length })}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={selection.length === 0}
              onClick={() => open('recusar', selection)}
            >
              {t('participantesPag.recusarSelecionados')}
            </Button>
          </div>
        )}

        {tab === 'presencas' && confirmados.length > 0 && (
          <div className="participants__toolbar">
            <Checkbox
              label={t('participantesPag.selecionarTodos')}
              checked={allSelected}
              disabled={selectableIds.length === 0}
              onChange={(change) => setSelected(change.target.checked ? selectableIds : [])}
            />
            <Button size="sm" disabled={selection.length === 0 || busy} onClick={() => markPresence(selection, true)}>
              {t('participantesPag.marcarSelecionados')}
            </Button>
          </div>
        )}

        <Table
          caption={t('participantesPag.legenda', { tab: SEPARADORES_PARTICIPANTES.find((item) => item.value === tab)?.label ?? '' })}
          columns={columns}
          rows={rowsByTab[tab]}
          getRowKey={(row) => row.registration.id}
          emptyMessage={t(EMPTY[tab])}
          actions={
            tab === 'por-validar'
              ? ({ registration, user: student }) => (
                  <>
                    <Button
                      size="sm"
                      aria-label={t('participantesPag.validarDe', { name: student.name })}
                      onClick={() => open('validar', [registration.id])}
                    >
                      {t('inscritosPag.validar')}
                    </Button>
                    <Button
                      size="sm"
                      variant="link"
                      aria-label={t('participantesPag.recusarDe', { name: student.name })}
                      onClick={() => open('recusar', [registration.id])}
                    >
                      {t('adminEvento.recusar')}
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
                        aria-label={t('inscritosPag.anularDe', { name: student.name })}
                        onClick={() => markPresence([registration.id], false)}
                      >
                        {t('inscritosPag.anular')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy}
                        aria-label={t('inscritosPag.marcarDe', { name: student.name })}
                        onClick={() => markPresence([registration.id], true)}
                      >
                        {t('inscritosPag.marcar')}
                      </Button>
                    )
                : undefined
          }
        />
      </Tabs>

      <Modal
        open={!!decision}
        onClose={() => setDecision(null)}
        title={refusing ? (isBatch ? actionLabel : t('participantesPag.recusarInscricao')) : isBatch ? actionLabel : t('participantesPag.validarInscricao')}
        description={
          isBatch
            ? t(refusing ? 'participantesPag.vaisRecusarLote' : 'participantesPag.vaisValidarLote')
            : refusing
              ? t('participantesPag.vaisRecusar', { name: decisionNames[0] })
              : t('participantesPag.vaisValidar', { name: decisionNames[0], title: event.title })
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setDecision(null)}>
              {t('envio.cancelar')}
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
            label={t('participantesPag.motivo')}
            rows={3}
            placeholder={t('participantesPag.motivoPlaceholder')}
            value={reason}
            onChange={(change) => setReason(change.target.value)}
          />
        )}
      </Modal>

      <ExportParticipantsModal
        open={exporting}
        summary={joinMeta(event.title, tc(exportRows.length, 'exportar.participantes.um', 'exportar.participantes.varios'))}
        onClose={() => setExporting(false)}
        onExport={exportList}
      />
    </div>
  )
}

export default ParticipantsPage
