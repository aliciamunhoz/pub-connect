import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import SavedSummary from '../../components/ui/SavedSummary'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import Tabs from '../../components/ui/Tabs'
import { EVENT_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { eventLocationName } from '../../data/agenda'
import {
  SEPARADORES_EVENTOS,
  isSeparadorEventos,
  meusEventosPorSeparador,
} from '../../data/painelOrganizador'
import type { SeparadorEventos } from '../../data/painelOrganizador'
import { resumoEvento } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerEventPath, organizerManagePath } from '../../routeTable'
import type { AcademicEvent, AppData } from '../../types'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import './MyEventsPage.css'

/** Mensagem de lista vazia em cada separador. */
const EMPTY: Record<SeparadorEventos, string> = {
  ativos: 'Não tens eventos ativos. Cria um evento para começar.',
  rascunhos: 'Não tens rascunhos guardados.',
  terminados: 'Ainda não tens eventos terminados.',
}

/** Célula de inscritos (`—` quando não se aplica). */
function registeredCell(event: AcademicEvent) {
  // Eventos em aprovação ainda não aceitam inscrições.
  if (event.status === 'pendente') return '—'
  if (event.capacity === null) {
    return event.registered === null || event.status === 'rascunho' ? '—' : String(event.registered)
  }
  const unit = event.capacityUnit === 'equipas' ? ' equipas' : ''
  return `${event.registered ?? 0}/${event.capacity}${unit}`
}

/** Inscrições por validar, só nos eventos publicados ativos. */
function pendingCell(event: AcademicEvent, tab: SeparadorEventos) {
  // Inscrições por validar só fazem sentido em eventos publicados.
  return tab === 'ativos' && event.status === 'publicado' ? String(event.pendingValidation) : '—'
}

/** Colunas da tabela, que mudam com o separador. */
function buildColumns(db: AppData, tab: SeparadorEventos): TableColumn<AcademicEvent>[] {
  return [
    {
      key: 'evento',
      header: 'Evento',
      emphasis: true,
      render: (event) => (
        <Link to={organizerEventPath(event.id)} className="my-events__title" title={event.title}>
          {event.title}
        </Link>
      ),
    },
    {
      key: 'data',
      header: 'Data',
      render: (event) => (
        <span className="my-events__nowrap">{joinMeta(formatDate(event.date), formatTime(event.date))}</span>
      ),
    },
    {
      key: 'local',
      header: 'Local',
      render: (event) => <span className="my-events__clip">{eventLocationName(db, event)}</span>,
    },
    { key: 'inscritos', header: 'Inscritos', render: registeredCell },
    { key: 'validar', header: 'Por validar', render: (event) => pendingCell(event, tab) },
    {
      key: 'estado',
      header: 'Estado',
      render: (event) => <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</Badge>,
    },
  ]
}

/** Ações de cada evento conforme o separador e o estado. */
function renderActions(event: AcademicEvent, tab: SeparadorEventos) {
  // As ações mudam com o separador: certificados nos terminados, continuar nos rascunhos, gerir nos ativos.
  if (tab === 'terminados') {
    return (
      <Link
        to={organizerEventPath(event.id)}
        className="btn btn--link btn--sm"
        aria-label={`Ver resumo de ${event.title}`}
      >
        Ver resumo
      </Link>
    )
  }
  if (tab === 'rascunhos') {
    return (
      <Link
        to={`/organizador/eventos/novo?rascunho=${encodeURIComponent(event.id)}`}
        className="btn btn--link btn--sm"
        aria-label={`Continuar ${event.title}`}
      >
        Continuar
      </Link>
    )
  }
  return (
    <>
      {event.status === 'publicado' && (
        <Link
          to={organizerManagePath(event.id, 'participantes')}
          className="btn btn--primary btn--sm"
          aria-label={`Gerir participantes de ${event.title}`}
        >
          Gerir
        </Link>
      )}
      <Link
        to={organizerManagePath(event.id, 'editar')}
        className="btn btn--link btn--sm"
        aria-label={`Editar ${event.title}`}
      >
        Editar
      </Link>
    </>
  )
}

/** Os eventos do organizador: ativos, rascunhos e terminados. */
function MyEventsPage() {
  useDocumentTitle('Os Meus Eventos')
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  // Depois de submeter um evento, o formulário passa o id no estado da navegação para mostrar a confirmação.
  const submittedId = (location.state as { submetido?: string } | null)?.submetido

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="my-events__empty">Não foi possível carregar os eventos: {error}</p>
  if (!db || !sessionUser) return <p className="my-events__empty">A carregar…</p>

  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  const groups = meusEventosPorSeparador(db, user)
  const tabParam = params.get('separador')
  const tab: SeparadorEventos = isSeparadorEventos(tabParam) ? tabParam : 'ativos'

  const submittedEvent = submittedId ? db.events.find((event) => event.id === submittedId) : undefined
  // Fecha a confirmação limpando o estado da navegação (assim não reaparece ao recarregar).
  const closeSubmitted = () => navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null })

  const changeTab = (value: string) => {
    const next = new URLSearchParams(params)
    // O separador por defeito não fica no URL.
    if (value === 'ativos') next.delete('separador')
    else next.set('separador', value)
    setParams(next, { replace: true })
  }

  return (
    <div className="my-events">
      <header className="my-events__header">
        <div className="my-events__heading">
          <h1 className="my-events__title-page">Os meus eventos</h1>
          <p className="my-events__subtitle">Criar, gerir e acompanhar os teus eventos</p>
        </div>
        <Link to="/organizador/eventos/novo" className="btn btn--primary btn--md">
          + Criar evento
        </Link>
      </header>

      <Tabs
        label="Os meus eventos"
        value={tab}
        onChange={changeTab}
        items={SEPARADORES_EVENTOS.map((item) => ({ ...item, count: groups[item.value].length }))}
      >
        <Table
          caption={`Os meus eventos · ${SEPARADORES_EVENTOS.find((item) => item.value === tab)?.label}`}
          columns={buildColumns(db, tab)}
          rows={groups[tab]}
          getRowKey={(event) => event.id}
          actions={(event) => renderActions(event, tab)}
          emptyMessage={EMPTY[tab]}
        />
      </Tabs>

      <Modal
        open={!!submittedEvent}
        onClose={closeSubmitted}
        icon="OK"
        title="Evento submetido!"
        description={
          submittedEvent &&
          (submittedEvent.status === 'publicado'
            ? `O ${submittedEvent.title} foi publicado na agenda.`
            : `O ${submittedEvent.title} foi enviado para aprovação da administração. Vais receber uma notificação quando for publicado na agenda.`)
        }
        actions={
          submittedEvent && (
            <>
              <Link to={organizerEventPath(submittedEvent.id)} className="btn btn--secondary btn--md">
                Ver evento
              </Link>
              <button type="button" className="btn btn--primary btn--md" onClick={closeSubmitted}>
                Voltar aos meus eventos
              </button>
            </>
          )
        }
      >
        {submittedEvent && <SavedSummary summary={resumoEvento(submittedEvent)} />}
      </Modal>
    </div>
  )
}

export default MyEventsPage
