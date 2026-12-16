import { useState } from 'react'
import { Calendar } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import RegistrationDialog from '../../components/events/RegistrationDialog'
import LatestNotificationsCard from '../../components/home/LatestNotificationsCard'
import { useEventRegistration } from '../../components/events/useEventRegistration'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import { REGISTRATION_STATUS, registrationLabel } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aderirGrupo } from '../../data/estudante'
import { proximosEventos, sugestoesPara } from '../../data/paginaInicial'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { eventTypeLabel, groupTypeLabel, interestLabel, opportunityTypeLabel } from '../../i18n/labels'
import { richText } from '../../i18n/richText'
import { studentEventPath } from '../../routeTable'
import { formatDate, formatShortDate, formatTime, joinMeta } from '../../utils/format'
import '../../components/home/Home.css'

/** Página inicial do estudante: próximos eventos, sugestões e últimas notificações. */
function HomePage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('menu.paginaInicial'))
  const navigate = useNavigate()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const [busy, setBusy] = useState<string | null>(null)
  const registrationFlow = useEventRegistration(sessionUser?.id)

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="home__empty">{t('comum.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="home__empty">{t('comum.aCarregar')}</p>

  const userId = sessionUser.id
  // Usa os dados atuais do utilizador (o perfil pode ter mudado).
  const user = db.users.find((item) => item.id === userId) ?? sessionUser
  const firstName = user.name.split(' ')[0]
  const subtitle = user.role === 'estudante' ? joinMeta(user.course, t('comum.ano', { year: user.year })) : user.roleLabel
  // Eventos em que está inscrito primeiro, completados com sugestões.
  const upcoming = proximosEventos(db, userId)
  const suggestions = sugestoesPara(db, userId)
  const hasInterests = (user.interests?.length ?? 0) > 0
  const hasSuggestions = !!(suggestions.event || suggestions.group || suggestions.opportunity)

  const run = async (key: string, action: () => Promise<string>) => {
    setBusy(key)
    try {
      // Corre uma ação com o cartão ocupado e mostra a mensagem que ela devolve.
      toast.success(await action())
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('comum.erroAcao'))
    } finally {
      setBusy(null)
    }
  }

  const join = (groupId: string) =>
    run(`group:${groupId}`, async () => {
      const { group, result } = await aderirGrupo(userId, groupId)
      return result === 'membro'
        ? t('inicioEstudante.aderiste', { name: group.name })
        : t('inicioEstudante.pedidoEnviado', { name: group.name })
    })

  return (
    <div className="home">
      <header className="home__header">
        <h1 className="home__title">{t('comum.ola', { name: firstName })}</h1>
        <p className="home__subtitle">{subtitle}</p>
      </header>

      <div className="home__columns">
        <Card as="section" className="home__card" aria-labelledby="home-eventos">
          <div className="home__card-head">
            <h2 id="home-eventos" className="home__card-title">
              {t('inicioEstudante.proximosEventos')}
            </h2>
            <Link to="/estudante/agenda" className="home__link">
              {t('comum.verAgenda')}
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="home__empty">{t('inicioEstudante.semEventos')}</p>
          ) : (
            <ul className="home__list">
              {upcoming.map(({ event, registration }) => (
                <li key={event.id} className="home__item">
                  <span className="home__item-icon" aria-hidden="true">
                    <Calendar size={22} strokeWidth={1.75} />
                  </span>
                  <div className="home__item-text">
                    <Link to={studentEventPath(event.id)} className="home__item-title">
                      {event.title}
                    </Link>
                    <span className="home__item-meta">
                      {joinMeta(formatDate(event.date), formatTime(event.date), event.location ?? t('comum.localADefinir'))}
                    </span>
                  </div>
                  {registration ? (
                    <Badge tone={REGISTRATION_STATUS[registration.status].tone}>
                      {registrationLabel(registration.status)}
                    </Badge>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={registrationFlow.busyId === event.id}
                      aria-label={t('comum.inscreverMeEm', { title: event.title })}
                      onClick={() => registrationFlow.register(event)}
                    >
                      {t('comum.inscreverMe')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <LatestNotificationsCard db={db} user={user} />
      </div>

      <Card as="section" aria-labelledby="home-sugestoes">
        <div className="home__card-head home__card-head--suggestions">
          <h2 id="home-sugestoes" className="home__card-title">
            {t('inicioEstudante.sugestoes')}
          </h2>
          {suggestions.basedOn.length > 0 && (
            <span className="home__based-on">
              {t('inicioEstudante.comBaseEm', { list: suggestions.basedOn.map(interestLabel).join(', ') })}
            </span>
          )}
        </div>

        {!hasInterests ? (
          <p className="home__empty">
            {/* O link fica no sítio do marcador `{link}`, que muda de posição entre idiomas. */}
            {richText(t('inicioEstudante.semInteresses'), {
              link: <Link to="/estudante/perfil">{t('inicioEstudante.adicionaInteresses')}</Link>,
            })}
          </p>
        ) : !hasSuggestions ? (
          <p className="home__empty">{t('inicioEstudante.semSugestoes')}</p>
        ) : (
          <ul className="home__suggestions">
            {suggestions.event && (
              <li className="home__suggestion">
                <Chip tone="primary">{t('inicioEstudante.chipEvento', { type: eventTypeLabel(suggestions.event) })}</Chip>
                <h3 className="home__suggestion-title">
                  <Link to={studentEventPath(suggestions.event.id)}>{suggestions.event.title}</Link>
                </h3>
                <p className="home__suggestion-meta">
                  {joinMeta(formatShortDate(suggestions.event.date), suggestions.event.location ?? t('comum.localADefinir'))}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={registrationFlow.busyId === suggestions.event.id}
                  aria-label={t('comum.inscreverMeEm', { title: suggestions.event.title })}
                  onClick={() => suggestions.event && registrationFlow.register(suggestions.event)}
                >
                  {t('comum.inscreverMe')}
                </Button>
              </li>
            )}
            {suggestions.group && (
              <li className="home__suggestion">
                <Chip tone="accent">{groupTypeLabel(suggestions.group)}</Chip>
                <h3 className="home__suggestion-title">
                  <Link to={`/estudante/grupos/${suggestions.group.id}`}>{suggestions.group.name}</Link>
                </h3>
                <p className="home__suggestion-meta">
                  {tc(suggestions.group.membersCount, 'comum.membros.um', 'comum.membros.varios')}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy === `group:${suggestions.group.id}`}
                  aria-label={t(
                    suggestions.group.access === 'livre' ? 'inicioEstudante.aderirA' : 'inicioEstudante.pedirAdesaoA',
                    { name: suggestions.group.name },
                  )}
                  onClick={() => suggestions.group && join(suggestions.group.id)}
                >
                  {suggestions.group.access === 'livre' ? t('inicioEstudante.aderir') : t('inicioEstudante.pedirAdesao')}
                </Button>
              </li>
            )}
            {suggestions.opportunity && (
              <li className="home__suggestion">
                <Chip tone="primary">
                  {t('inicioEstudante.chipOportunidade', { type: opportunityTypeLabel(suggestions.opportunity) })}
                </Chip>
                <h3 className="home__suggestion-title">
                  <Link to={`/estudante/oportunidades/${suggestions.opportunity.id}`}>
                    {suggestions.opportunity.title}
                  </Link>
                </h3>
                <p className="home__suggestion-meta">
                  {joinMeta(suggestions.opportunity.entity, t('comum.ate', { date: formatShortDate(suggestions.opportunity.deadline) }))}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={t('comum.verDetalhesDe', { title: suggestions.opportunity.title })}
                  onClick={() => suggestions.opportunity && navigate(`/estudante/oportunidades/${suggestions.opportunity.id}`)}
                >
                  {t('comum.verDetalhes')}
                </Button>
              </li>
            )}
          </ul>
        )}
      </Card>

      <RegistrationDialog result={registrationFlow.result} onClose={registrationFlow.close} />
    </div>
  )
}

export default HomePage
