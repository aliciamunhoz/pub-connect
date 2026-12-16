import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import DateBlock from '../../components/events/DateBlock'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import Tabs from '../../components/ui/Tabs'
import { EVENT_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventLocationName } from '../../data/agenda'
import {
  SEPARADORES_NUCLEO,
  decidirPedido,
  desfazerPedido,
  eventosDoNucleo,
  grupoGerido,
  isSeparadorNucleo,
  membrosConhecidos,
  membrosLabel,
  pedidosLabel,
  pedidosPendentes,
  tempoDoPedido,
} from '../../data/nucleo'
import type { DecisaoPedido, SeparadorNucleo } from '../../data/nucleo'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerGroupEventPath, organizerGroupPath, organizerManagePath } from '../../routeTable'
import type { AcademicEvent, Group } from '../../types'
import { groupTypeLabel } from '../../i18n/labels'
import { dateParts, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './ManageGroupPage.css'

/** Logótipo do grupo ou, sem logótipo, as iniciais. */
function GroupAvatar({ group, size = 'lg' }: { group: Group; size?: 'lg' | 'md' }) {
  const className = `manage-group__avatar manage-group__avatar--${size}`
  // Com logótipo mostra a imagem; sem ele, as iniciais.
  if (group.logo) return <img className={className} src={group.logo} alt="" />
  return (
    <span className={className} aria-hidden="true">
      {group.initials}
    </span>
  )
}

/** Rascunhos abrem no formulário de criação; os outros na edição. */
function editEventPath(event: AcademicEvent) {
  // Rascunhos continuam no formulário de criação; os restantes abrem a edição.
  return event.status === 'rascunho'
    ? `/organizador/eventos/novo?rascunho=${encodeURIComponent(event.id)}`
    : organizerManagePath(event.id, 'editar')
}

/** Gestão de um grupo: pedidos de adesão (com anular) e eventos do grupo. */
function ManageGroupPage() {
  const { groupId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const toast = useToast()
  const { t } = useLanguage()
  const [busy, setBusy] = useState<string | null>(null)
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const group = db && user ? grupoGerido(db, user, groupId) : null
  useDocumentTitle(group ? t('gerirGrupo.titulo', { name: group.name }) : t('grupo.gerir'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="manage-group__muted">{t('grupo.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="manage-group__muted">{t('comum.aCarregar')}</p>
  if (!group) return <NotFoundPage />

  const pedidos = pedidosPendentes(db, group)
  const membros = membrosConhecidos(db, group)
  const eventos = eventosDoNucleo(db, user, group)
  const tabParam = params.get('separador')
  // O separador vem do URL; por defeito, os pedidos.
  const tab: SeparadorNucleo = isSeparadorNucleo(tabParam) ? tabParam : 'pedidos'
  // Membros contados no grupo mas sem perfil na lista.
  const others = Math.max(0, group.membersCount - membros.length)

  const changeTab = (value: string) => {
    const next = new URLSearchParams(params)
    // O separador por defeito não fica no URL.
    if (value === 'pedidos') next.delete('separador')
    else next.set('separador', value)
    setParams(next, { replace: true })
  }

  const undo = async (decisao: DecisaoPedido, name: string) => {
    try {
      await desfazerPedido(user.id, decisao)
      toast.info(t('gerirGrupo.anulada', { name }))
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('gerirGrupo.erroDesfazer'))
    }
  }

  const decide = async (studentId: string, name: string, status: DecisaoPedido['status']) => {
    setBusy(studentId)
    try {
      const decisao = await decidirPedido(user.id, group.id, studentId, status)
      // Toast com "Desfazer" durante alguns segundos.
      toast.show(status === 'aceite' ? t('gerirGrupo.aceite', { name }) : t('gerirGrupo.recusado', { name }), {
        tone: status === 'aceite' ? 'success' : 'info',
        duration: 6000,
        action: { label: t('gerirGrupo.desfazer'), onClick: () => undo(decisao, name) },
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('gerirGrupo.erroTratar'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="manage-group">
      <Link to="/organizador/grupos" className="manage-group__back">
        {t('gerirGrupo.voltar')}
      </Link>

      <Card className="manage-group__hero">
        <div className="manage-group__identity">
          <GroupAvatar group={group} />
          <div className="manage-group__heading">
            <div className="manage-group__title-row">
              <h1 className="manage-group__title">{group.name}</h1>
              <Chip tone="accent">{groupTypeLabel(group)}</Chip>
            </div>
            {group.description && <p className="manage-group__description">{group.description}</p>}
            <p className="manage-group__stats">
              {membrosLabel(group.membersCount)}
              {pedidos.length > 0 && (
                <>
                  {' · '}
                  <strong>{pedidosLabel(pedidos.length)}</strong>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="manage-group__actions">
          <Link to={organizerGroupPath(group.id, 'editar')} className="btn btn--secondary btn--md">
            {t('gerirGrupo.editar')}
          </Link>
          <Link to={`/organizador/grupos/${encodeURIComponent(group.id)}/eventos/novo`} className="btn btn--primary btn--md">
            {t('gerirGrupo.novoEvento')}
          </Link>
        </div>
      </Card>

      <Tabs
        label={t('gerirGrupo.gestao')}
        value={tab}
        onChange={changeTab}
        items={SEPARADORES_NUCLEO.map((item) => ({
          value: item.value,
          label: item.label,
          count: item.value === 'pedidos' ? pedidos.length : undefined,
        }))}
      >
        {tab === 'pedidos' ? (
          <div className="manage-group__panels">
            <Card as="section" aria-labelledby="nucleo-pedidos">
              <div className="manage-group__section-head">
                <h2 id="nucleo-pedidos" className="manage-group__section-title">
                  {t('gerirGrupo.pedidosTitulo')}
                </h2>
                <p className="manage-group__muted">
                  {t('gerirGrupo.pedidosTexto')}
                </p>
              </div>
              {pedidos.length === 0 ? (
                <p className="manage-group__empty">{t('gerirGrupo.semPedidos')}</p>
              ) : (
                <ul className="manage-group__list">
                  {pedidos.map(({ request, user: student }) => (
                    <li key={student.id} className="manage-group__row">
                      <span className="manage-group__person-avatar" aria-hidden="true">
                        {student.initials}
                      </span>
                      <div className="manage-group__person">
                        <span className="manage-group__person-name">{student.name}</span>
                        <span className="manage-group__person-meta">
                          {joinMeta(t('gerirGrupo.ano', { year: student.year }), student.course, tempoDoPedido(request.requestedAt))}
                        </span>
                      </div>
                      <div className="manage-group__row-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy === student.id}
                          aria-label={t('gerirGrupo.recusarDe', { name: student.name })}
                          onClick={() => decide(student.id, student.name, 'recusado')}
                        >
                          {t('gerirGrupo.recusar')}
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy === student.id}
                          aria-label={t('gerirGrupo.aceitarDe', { name: student.name })}
                          onClick={() => decide(student.id, student.name, 'aceite')}
                        >
                          {t('gerirGrupo.aceitar')}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card as="section" aria-labelledby="nucleo-membros">
              <div className="manage-group__section-head">
                <h2 id="nucleo-membros" className="manage-group__section-title">
                  {t('grupo.membros', { count: group.membersCount })}
                </h2>
                <p className="manage-group__muted">{t('gerirGrupo.membrosTexto')}</p>
              </div>
              {membros.length === 0 ? (
                <p className="manage-group__empty">
                  {group.membersCount === 0
                    ? t('gerirGrupo.semMembros')
                    : t('gerirGrupo.registadosAntes', { members: membrosLabel(group.membersCount) })}
                </p>
              ) : (
                <ul className="manage-group__list">
                  {membros.map((student) => (
                    <li key={student.id} className="manage-group__row">
                      <span className="manage-group__person-avatar" aria-hidden="true">
                        {student.initials}
                      </span>
                      <div className="manage-group__person">
                        <span className="manage-group__person-name">{student.name}</span>
                        <span className="manage-group__person-meta">
                          {joinMeta(t('gerirGrupo.ano', { year: student.year }), student.course)}
                        </span>
                      </div>
                    </li>
                  ))}
                  {others > 0 && (
                    <li className="manage-group__more">{t('gerirGrupo.eMaisAntes', { members: membrosLabel(others) })}</li>
                  )}
                </ul>
              )}
            </Card>
          </div>
        ) : (
          <Card as="section" aria-labelledby="nucleo-eventos">
            <div className="manage-group__section-head">
              <h2 id="nucleo-eventos" className="manage-group__section-title">
                {t('gerirGrupo.eventosTitulo')}
              </h2>
              <p className="manage-group__muted">
                {t('gerirGrupo.eventosTexto')}
              </p>
            </div>
            {eventos.length === 0 ? (
              <p className="manage-group__empty">{t('gerirGrupo.semEventos')}</p>
            ) : (
              <ul className="manage-group__list">
                {eventos.map((event) => {
                  const status = EVENT_STATUS[event.status]
                  return (
                    <li key={event.id} className="manage-group__row">
                      <DateBlock date={event.date} />
                      <div className="manage-group__person">
                        <span className="manage-group__person-name">
                          {event.title} <Badge tone={status.tone}>{status.label}</Badge>
                        </span>
                        <span className="manage-group__person-meta">
                          {joinMeta(
                            dateParts(event.date).label,
                            formatTime(event.date),
                            eventLocationName(db, event),
                            event.status !== 'rascunho' && event.registered !== null ? t('gerirGrupo.inscritos', { count: event.registered }) : null,
                          )}
                        </span>
                      </div>
                      <div className="manage-group__row-actions">
                        {event.status !== 'rascunho' && (
                          <Link
                            to={organizerGroupEventPath(group.id, event.id)}
                            className="btn btn--secondary btn--sm"
                            aria-label={t('gerirGrupo.verInscritosDe', { title: event.title })}
                          >
                            {t('gerirGrupo.verInscritos')}
                          </Link>
                        )}
                        <Link
                          to={editEventPath(event)}
                          className="btn btn--primary btn--sm"
                          aria-label={t('adminEventos.editarDe', { title: event.title })}
                        >
                          {t('adminEventos.editar')}
                        </Link>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )}
      </Tabs>
    </div>
  )
}

export default ManageGroupPage
