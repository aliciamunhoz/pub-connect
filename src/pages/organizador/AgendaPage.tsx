import { Link } from 'react-router-dom'
import AgendaView from '../../components/events/AgendaView'
import { useLanguage } from '../../context/useLanguage'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerEventPath } from '../../routeTable'

/** Agenda académica vista pelo organizador. */
function OrganizerAgendaPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('agenda.titulo'))
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="agenda__empty">{t('agenda.erroCarregar', { error })}</p>
  if (!db) return <p className="agenda__empty">{t('comum.aCarregar')}</p>

  return (
    <AgendaView
      db={db}
      subtitle={t('agenda.subtituloOrganizador')}
      calendar
      contextualSubtitle
      headerActions={
        <Link to="/organizador/eventos/novo" className="btn btn--primary btn--md">
          {t('inicioOrganizador.criarEvento')}
        </Link>
      }
      eventHref={organizerEventPath}
      renderAction={(event) => (
        <Link
          to={organizerEventPath(event.id)}
          className="btn btn--secondary btn--sm"
          aria-label={t('comum.verDetalhesDe', { title: event.title })}
        >
          {t('comum.verDetalhes')}
        </Link>
      )}
    />
  )
}

export default OrganizerAgendaPage
