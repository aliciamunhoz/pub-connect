import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import DateBlock from '../../components/events/DateBlock'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import Tabs from '../../components/ui/Tabs'
import { EVENT_STATUS } from '../../components/ui/status'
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
  const [busy, setBusy] = useState<string | null>(null)
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const group = db && user ? grupoGerido(db, user, groupId) : null
  useDocumentTitle(group ? `Gerir · ${group.name}` : 'Gerir grupo')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="manage-group__muted">Não foi possível carregar o grupo: {error}</p>
  if (!db || !user) return <p className="manage-group__muted">A carregar…</p>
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
      toast.info(`Decisão anulada. O pedido de ${name} voltou a ficar pendente.`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível desfazer.')
    }
  }

  const decide = async (studentId: string, name: string, status: DecisaoPedido['status']) => {
    setBusy(studentId)
    try {
      const decisao = await decidirPedido(user.id, group.id, studentId, status)
      // Toast com "Desfazer" durante alguns segundos.
      toast.show(status === 'aceite' ? `Pedido de ${name} aceite` : `Pedido de ${name} recusado`, {
        tone: status === 'aceite' ? 'success' : 'info',
        duration: 6000,
        action: { label: 'Desfazer', onClick: () => undo(decisao, name) },
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível tratar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="manage-group">
      <Link to="/organizador/grupos" className="manage-group__back">
        ← Voltar a Grupos e Comunidades
      </Link>

      <Card className="manage-group__hero">
        <div className="manage-group__identity">
          <GroupAvatar group={group} />
          <div className="manage-group__heading">
            <div className="manage-group__title-row">
              <h1 className="manage-group__title">{group.name}</h1>
              <Chip tone="accent">{group.typeLabel}</Chip>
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
            Editar grupo
          </Link>
          <Link to={`/organizador/grupos/${encodeURIComponent(group.id)}/eventos/novo`} className="btn btn--primary btn--md">
            + Novo evento
          </Link>
        </div>
      </Card>

      <Tabs
        label="Gestão do grupo"
        value={tab}
        onChange={changeTab}
        items={SEPARADORES_NUCLEO.map((item) => ({
          ...item,
          count: item.value === 'pedidos' ? pedidos.length : undefined,
        }))}
      >
        {tab === 'pedidos' ? (
          <div className="manage-group__panels">
            <Card as="section" aria-labelledby="nucleo-pedidos">
              <div className="manage-group__section-head">
                <h2 id="nucleo-pedidos" className="manage-group__section-title">
                  Pedidos de Adesão Pendentes
                </h2>
                <p className="manage-group__muted">
                  Aprova ou recusa novos estudantes que pediram para integrar o núcleo.
                </p>
              </div>
              {pedidos.length === 0 ? (
                <p className="manage-group__empty">Não há pedidos de adesão pendentes.</p>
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
                          {joinMeta(`${student.year}.º Ano`, student.course, tempoDoPedido(request.requestedAt))}
                        </span>
                      </div>
                      <div className="manage-group__row-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy === student.id}
                          aria-label={`Recusar pedido de ${student.name}`}
                          onClick={() => decide(student.id, student.name, 'recusado')}
                        >
                          Recusar
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy === student.id}
                          aria-label={`Aceitar pedido de ${student.name}`}
                          onClick={() => decide(student.id, student.name, 'aceite')}
                        >
                          Aceitar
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
                  Membros ({group.membersCount})
                </h2>
                <p className="manage-group__muted">Estudantes que já fazem parte do grupo.</p>
              </div>
              {membros.length === 0 ? (
                <p className="manage-group__empty">
                  {group.membersCount === 0 ? 'O grupo ainda não tem membros.' : `${membrosLabel(group.membersCount)} registados antes da plataforma.`}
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
                          {joinMeta(`${student.year}.º Ano`, student.course)}
                        </span>
                      </div>
                    </li>
                  ))}
                  {others > 0 && (
                    <li className="manage-group__more">e mais {membrosLabel(others)} registados antes da plataforma</li>
                  )}
                </ul>
              )}
            </Card>
          </div>
        ) : (
          <Card as="section" aria-labelledby="nucleo-eventos">
            <div className="manage-group__section-head">
              <h2 id="nucleo-eventos" className="manage-group__section-title">
                Eventos Organizados pelo Núcleo
              </h2>
              <p className="manage-group__muted">
                Consulta e gere os eventos publicados ou em rascunho associados a este grupo.
              </p>
            </div>
            {eventos.length === 0 ? (
              <p className="manage-group__empty">Ainda não há eventos associados a este grupo.</p>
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
                            event.status !== 'rascunho' && event.registered !== null ? `${event.registered} inscritos` : null,
                          )}
                        </span>
                      </div>
                      <div className="manage-group__row-actions">
                        {event.status !== 'rascunho' && (
                          <Link
                            to={organizerGroupEventPath(group.id, event.id)}
                            className="btn btn--secondary btn--sm"
                            aria-label={`Ver inscritos de ${event.title}`}
                          >
                            Ver inscritos
                          </Link>
                        )}
                        <Link
                          to={editEventPath(event)}
                          className="btn btn--primary btn--sm"
                          aria-label={`Editar ${event.title}`}
                        >
                          Editar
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
