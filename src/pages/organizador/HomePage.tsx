import { Calendar } from 'lucide-react'
import { Link } from 'react-router-dom'
import LatestNotificationsCard from '../../components/home/LatestNotificationsCard'
import Card from '../../components/ui/Card'
import KpiCard from '../../components/ui/KpiCard'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { kpisOrganizador, meusProximosEventos, sugestoesOrganizador } from '../../data/painelOrganizador'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { TranslateFn } from '../../i18n/translate'
import { organizerEventPath } from '../../routeTable'
import type { AcademicEvent } from '../../types'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import '../../components/home/Home.css'

/** Texto das vagas de um evento no painel; recebe o `t` do idioma atual. */
function capacityMeta(event: AcademicEvent, t: TranslateFn) {
  // Sem limite de vagas não há contagem a mostrar.
  if (event.capacity === null) return t('inicioOrganizador.entradaLivre')
  const vars = { registered: event.registered ?? 0, capacity: event.capacity }
  // Em eventos por equipas a contagem diz "equipas".
  return t(
    event.capacityUnit === 'equipas' ? 'inicioOrganizador.equipasInscritas' : 'inicioOrganizador.inscritos',
    vars,
  )
}

/** Painel do organizador: indicadores, próximos eventos e sugestões. */
function OrganizerHomePage() {
  const { t } = useLanguage()
  useDocumentTitle(t('menu.paginaInicial'))
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="home__empty">{t('comum.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="home__empty">{t('comum.aCarregar')}</p>

  // Usa os dados atuais do utilizador (o perfil pode ter mudado noutro separador).
  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  const firstName = user.name.split(' ')[0]
  const subtitle = user.role === 'estudante' ? user.roleLabel : joinMeta(user.entity, user.roleLabel)
  const kpis = kpisOrganizador(db, user)
  const upcoming = meusProximosEventos(db, user)
  const suggestions = sugestoesOrganizador(db, user)

  return (
    <div className="home">
      <header className="home__header home__header--split">
        <div className="home__heading">
          <h1 className="home__title">{t('comum.ola', { name: firstName })}</h1>
          <p className="home__subtitle">{subtitle}</p>
        </div>
        <div className="home__actions">
          <Link to="/organizador/agenda" className="btn btn--secondary btn--md">
            {t('comum.verAgenda')}
          </Link>
          <Link to="/organizador/eventos/novo" className="btn btn--primary btn--md">
            {t('inicioOrganizador.criarEvento')}
          </Link>
        </div>
      </header>

      <section className="home__kpis" aria-label={t('comum.indicadores')}>
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} note={kpi.note} />
        ))}
      </section>

      <div className="home__columns">
        <Card as="section" className="home__card" aria-labelledby="home-eventos">
          <div className="home__card-head">
            <h2 id="home-eventos" className="home__card-title">
              {t('inicioOrganizador.proximosEventos')}
            </h2>
            <Link to="/organizador/eventos" className="home__link">
              {t('comum.verTodos')}
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="home__empty">{t('inicioOrganizador.semEventos')}</p>
          ) : (
            <ul className="home__list">
              {upcoming.map((event) => (
                <li key={event.id} className="home__item">
                  <span className="home__item-icon" aria-hidden="true">
                    <Calendar size={22} strokeWidth={2} />
                  </span>
                  <div className="home__item-text">
                    <Link to={organizerEventPath(event.id)} className="home__item-title">
                      {event.title}
                    </Link>
                    <span className="home__item-meta">
                      {joinMeta(formatDate(event.date), formatTime(event.date), capacityMeta(event, t))}
                    </span>
                  </div>
                  <Link
                    to={organizerEventPath(event.id)}
                    className="btn btn--secondary btn--sm"
                    aria-label={t('inicioOrganizador.gerirEvento', { title: event.title })}
                  >
                    {t('inicioOrganizador.gerir')}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <LatestNotificationsCard db={db} user={user} />
      </div>

      <Card as="section" aria-labelledby="home-sugestoes">
        <h2 id="home-sugestoes" className="home__card-title">
          {t('inicioOrganizador.sugestoes')}
        </h2>
        {suggestions.length === 0 ? (
          <p className="home__empty">{t('comum.semSugestoes')}</p>
        ) : (
          <ul className="home__tips">
            {suggestions.map((suggestion) => (
              <li key={suggestion.id} className="home__tip">
                <p className="home__tip-text">{suggestion.text}</p>
                <Link to={suggestion.to} className="home__link">
                  {suggestion.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

export default OrganizerHomePage
