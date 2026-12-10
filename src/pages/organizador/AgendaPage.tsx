import { Link } from 'react-router-dom'
import AgendaView from '../../components/events/AgendaView'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerEventPath } from '../../routeTable'

/** Agenda académica vista pelo organizador. */
function OrganizerAgendaPage() {
  useDocumentTitle('Agenda Académica')
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="agenda__empty">Não foi possível carregar a agenda: {error}</p>
  if (!db) return <p className="agenda__empty">A carregar…</p>

  return (
    <AgendaView
      db={db}
      subtitle="Todos os eventos da UPB"
      calendar
      contextualSubtitle
      headerActions={
        <Link to="/organizador/eventos/novo" className="btn btn--primary btn--md">
          + Criar evento
        </Link>
      }
      eventHref={organizerEventPath}
      renderAction={(event) => (
        <Link
          to={organizerEventPath(event.id)}
          className="btn btn--secondary btn--sm"
          aria-label={`Ver detalhes de ${event.title}`}
        >
          Ver detalhes
        </Link>
      )}
    />
  )
}

export default OrganizerAgendaPage
