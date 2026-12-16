import { Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { aderirGrupo, participarSessao } from '../../data/estudante'
import { estadoNoGrupo, grupoParaEstudante, membersLabel, membrosDoGrupo, proximasSessoes } from '../../data/grupos'
import { grupoGerido } from '../../data/nucleo'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerGroupPath, rolePath } from '../../routeTable'
import type { GroupSession } from '../../types'
import { groupAccessLabel, groupTypeLabel } from '../../i18n/labels'
import { formatTime, formatWeekdayDate, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './GroupDetailPage.css'

/** Número de avatares de membros mostrados antes do "+N". */
const VISIBLE_AVATARS = 4

/** Detalhe de um grupo: adesão, próximas sessões e membros. */
function GroupDetailPage() {
  const { groupId = '' } = useParams()
  const toast = useToast()
  const { t } = useLanguage()
  const { user } = useSession()
  const { db, error } = useDb()
  const [busy, setBusy] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const group = db ? grupoParaEstudante(db, groupId) : null
  useDocumentTitle(group?.name ?? (db ? t('detalheEvento.naoEncontrada') : t('grupo.detalhe')))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="group-detail__muted">{t('grupo.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="group-detail__muted">{t('comum.aCarregar')}</p>
  if (!group) return <NotFoundPage />

  const membership = estadoNoGrupo(group, user.id)
  // Organizadores e administradores que gerem este grupo veem o atalho para a gestão.
  const manages = user.role !== 'estudante' && grupoGerido(db, user, group.id) !== null
  const manager = db.users.find((item) => item.id === group.managerId)
  const members = membrosDoGrupo(db, group)
  const avatars = members.slice(0, VISIBLE_AVATARS)
  // Avatares mostrados e quantos ficam no "+N"; `unlisted` são membros contados mas sem perfil visível.
  const hidden = Math.max(0, group.membersCount - avatars.length)
  const unlisted = Math.max(0, group.membersCount - members.length)
  const sessions = proximasSessoes(group)

  const join = async () => {
    setBusy('grupo')
    try {
      const { result } = await aderirGrupo(user.id, group.id)
      // Grupos abertos aceitam logo; nos restantes fica um pedido pendente.
      if (result === 'membro') toast.success(t('grupos.aderiste', { name: group.name }))
      else toast.info(t('grupo.pedidoEnviado'))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('grupos.erroAderir'))
    } finally {
      setBusy(null)
    }
  }

  const attend = async (session: GroupSession) => {
    // Só os membros podem participar nas sessões.
    if (membership !== 'membro') {
      toast.info(t('grupo.adereSessoes'))
      return
    }
    setBusy(session.id)
    try {
      await participarSessao(user.id, group.id, session.id)
      toast.success(t('grupo.participacaoConfirmada', { title: session.title }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('grupo.erroParticipar'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="group-detail">
      <nav className="group-detail__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to={rolePath(user.role, 'grupos')}>{t('adminGrupos.titulo')}</Link>
          </li>
          <li aria-current="page">{group.name}</li>
        </ol>
      </nav>

      <header className="group-detail__header">
        <div className="group-detail__heading">
          <h1 className="group-detail__title">{group.name}</h1>
          <p className="group-detail__muted">
            {joinMeta(groupTypeLabel(group), membersLabel(group.membersCount), manager && t('grupo.moderadoPor', { name: manager.name }))}
          </p>
        </div>
        {manages ? (
          <Link to={organizerGroupPath(group.id, 'gerir')} className="btn btn--primary btn--md">
            {t('grupo.gerir')}
          </Link>
        ) : membership === 'membro' ? (
          <Badge tone="success">{t('grupos.membro')}</Badge>
        ) : membership === 'pedido' ? (
          <Badge tone="warning">{t('grupos.pedidoEnviadoBadge')}</Badge>
        ) : (
          <Button disabled={busy === 'grupo'} onClick={join}>
            {group.access === 'livre' ? t('grupo.aderir') : t('grupo.pedirAdesao')}
          </Button>
        )}
      </header>

      <div className="group-detail__layout">
        <div className="group-detail__main">
          <Card as="section" aria-labelledby="grupo-sobre">
            <h2 id="grupo-sobre" className="group-detail__card-title">
              {t('grupo.sobre')}
            </h2>
            <p className="group-detail__muted">{group.about ?? group.description}</p>
            {group.tags && group.tags.length > 0 && (
              <ul className="group-detail__tags" aria-label={t('grupo.etiquetas')}>
                {group.tags.map((tag) => (
                  <li key={tag}>
                    <Chip>{tag}</Chip>
                  </li>
                ))}
              </ul>
            )}
            <p className="group-detail__small">{groupAccessLabel(group)}</p>
          </Card>

          <Card as="section" aria-labelledby="grupo-sessoes">
            <h2 id="grupo-sessoes" className="group-detail__card-title">
              {t('grupo.proximasSessoes')}
            </h2>
            {sessions.length === 0 ? (
              <p className="group-detail__muted">{t('grupo.semSessoes')}</p>
            ) : (
              <ul className="group-detail__sessions">
                {sessions.map((session) => {
                  const going = session.attendeeIds?.includes(user.id)
                  const full = session.capacity !== null && (session.registered ?? 0) >= session.capacity
                  return (
                    <li key={session.id} className="group-detail__session">
                      <span className="group-detail__session-icon" aria-hidden="true">
                        <Users size={22} strokeWidth={2} />
                      </span>
                      <div className="group-detail__session-text">
                        <span className="group-detail__session-title">{session.title}</span>
                        <span className="group-detail__session-meta">
                          {joinMeta(
                            formatWeekdayDate(session.date),
                            formatTime(session.date),
                            session.location,
                            session.capacity !== null && t('grupo.vagas', { registered: session.registered ?? 0, capacity: session.capacity }),
                          )}
                        </span>
                      </div>
                      {going ? (
                        <Badge tone="success">{t('grupo.vaisParticipar')}</Badge>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy === session.id || full}
                          aria-label={t('grupo.vouParticiparEm', { title: session.title })}
                          onClick={() => attend(session)}
                        >
                          {full ? t('grupo.lotada') : t('grupo.vouParticipar')}
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        <Card as="section" className="group-detail__members" aria-labelledby="grupo-membros">
          <div className="group-detail__card-head">
            <h2 id="grupo-membros" className="group-detail__card-title">
              {t('grupo.membros', { count: group.membersCount })}
            </h2>
            {members.length > 0 && (
              <button
                type="button"
                className="group-detail__link"
                aria-expanded={showAll}
                aria-controls="grupo-membros-lista"
                onClick={() => setShowAll((value) => !value)}
              >
                {showAll ? t('grupo.verMenos') : t('comum.verTodos')}
              </button>
            )}
          </div>
          {group.membersCount === 0 ? (
            <p className="group-detail__muted">{t('grupo.semMembros')}</p>
          ) : showAll ? (
            <ul id="grupo-membros-lista" className="group-detail__member-list">
              {members.map((member) => (
                <li key={member.id}>
                  <span className="group-detail__avatar" aria-hidden="true">
                    {member.initials}
                  </span>
                  <span>
                    {member.id === user.id ? t('grupo.tu', { name: member.name }) : member.name}
                    {member.id === group.managerId && <span className="group-detail__role">{t('grupo.moderador')}</span>}
                  </span>
                </li>
              ))}
              {unlisted > 0 && <li className="group-detail__small">{t('grupo.eMais', { members: membersLabel(unlisted) })}</li>}
            </ul>
          ) : (
            <ul id="grupo-membros-lista" className="group-detail__avatars" aria-label={membersLabel(group.membersCount)}>
              {avatars.map((member) => (
                <li key={member.id} className="group-detail__avatar" title={member.name}>
                  <span aria-hidden="true">{member.initials}</span>
                  <span className="sr-only">{member.name}</span>
                </li>
              ))}
              {hidden > 0 && (
                <li className="group-detail__avatar">
                  <span aria-hidden="true">+{hidden}</span>
                  <span className="sr-only">{t('grupo.eMais', { members: membersLabel(hidden) })}</span>
                </li>
              )}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

export default GroupDetailPage
