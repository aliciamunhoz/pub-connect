import { useState } from 'react'
import type { FormEvent } from 'react'
import { Info } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import CancelEventModal from '../../components/events/CancelEventModal'
import type { CancelOptions } from '../../components/events/CancelEventModal'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { EVENT_STATUS } from '../../components/ui/status'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import {
  cancelarEvento,
  contagemDoEvento,
  editarEvento,
  formularioDeEdicao,
  grupoDoEvento,
  mudancasLogisticas,
  validarEdicao,
} from '../../data/eventosNucleo'
import type { CampoEdicao, EdicaoForm } from '../../data/eventosNucleo'
import { isOwnEvent } from '../../data/organizador'
import { resumoEvento } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerEventPath, organizerGroupPath } from '../../routeTable'
import type { AcademicEvent, AppData, Group, User } from '../../types'
import NotFoundPage from '../NotFoundPage'
import './EditGroupPage.css'
import './EditEventPage.css'

/** `group` existe quando o evento pertence a um grupo. */
type EditProps = {
  db: AppData
  user: User
  event: AcademicEvent
  group: Group | null
}

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoEdicao) => `editar-evento-${field}`

/** Edição de um evento publicado: logística, aviso aos inscritos e cancelamento. */
function EditEventForm({ db, user, event, group }: EditProps) {
  const toast = useToast()
  const saved = useSavedSummary()
  const navigate = useNavigate()
  // `tc` escolhe singular ou plural conforme o número.
  const { t, tc } = useLanguage()
  const [form, setForm] = useState<EdicaoForm>(() => formularioDeEdicao(event))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState(true)
  const [cancelOpen, setCancelOpen] = useState(false)

  // Eventos de um grupo voltam à gestão do grupo; os outros, a "Os meus eventos".
  const back = group ? organizerGroupPath(group.id, 'gerir') : '/organizador/eventos'
  const backLabel = group ? group.name : t('meusEventos.titulo')
  const counts = contagemDoEvento(db, event.id)
  const inscritos = counts.confirmados + counts.pendentes
  const errors = validarEdicao(db, event, form)
  const shown = (field: CampoEdicao) => (tried ? errors[field] : undefined)
  const capacity = Number(form.capacity)
  // Vagas que sobram com a nova capacidade; `null` se a capacidade for inválida.
  const free = Number.isInteger(capacity) && capacity > 0 ? Math.max(0, capacity - inscritos) : null
  // Mudanças de data, hora ou local, que justificam avisar os inscritos.
  const logistic = mudancasLogisticas(event, form)
  const alertActive = event.status === 'publicado'
  // Compara com o evento gravado para saber se há alterações.
  const dirty = JSON.stringify(form) !== JSON.stringify(formularioDeEdicao(event))
  const locationOptions = db.locations
    .filter((location) => ['edificios', 'salas', 'bibliotecas', 'estudo'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
  // Um evento em revisão não pode mudar de estado aqui.
  const statusOptions =
    event.status === 'pendente'
      ? [{ value: 'pendente', label: t('editarEvento.emRevisao') }]
      : [
          { value: 'publicado', label: t('editarEvento.publicadoVisivel') },
          { value: 'concluido', label: t('estadoEvento.concluido') },
        ]
  const status = EVENT_STATUS[event.status]

  const update = <K extends keyof EdicaoForm>(key: K, value: EdicaoForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const save = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault()
    setTried(true)
    const first = (Object.keys(errors) as CampoEdicao[]).find((field) => errors[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info(t('formEventoAdmin.corrigeGuardar'))
      return
    }
    // Nada mudou: não grava nem avisa ninguém.
    if (!dirty) {
      toast.info(t('definicoes.semAlteracoes'))
      return
    }
    setBusy(true)
    try {
      const { event: updated, alerted } = await editarEvento(user.id, event.id, form, email)
      // Recarrega o formulário com o evento gravado.
      setForm(formularioDeEdicao(updated))
      setTried(false)
      saved.show({
        title: t('formEventoAdmin.alteracoesGuardadas'),
        description:
          alerted > 0
            ? `${updated.title} · ${tc(alerted, 'editarEvento.avisados.um', 'editarEvento.avisados.varios')}`
            : updated.title,
        before: resumoEvento(event),
        summary: resumoEvento(updated),
        links: [{ label: t('eventoGrupo.verEvento'), to: organizerEventPath(updated.id) }],
        closeLabel: t('formEventoAdmin.continuarEditar'),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formEventoAdmin.erroAlteracoes'))
    } finally {
      setBusy(false)
    }
  }

  const discard = () => {
    setForm(formularioDeEdicao(event))
    setTried(false)
    toast.info(t('editarEvento.descartadas'))
  }

  const confirmCancel = async (reason: string, options: CancelOptions) => {
    setBusy(true)
    try {
      const count = await cancelarEvento(user.id, event.id, reason, options)
      setCancelOpen(false)
      toast.success(
        count > 0
          ? tc(count, 'editarEvento.canceladoAvisados.um', 'editarEvento.canceladoAvisados.varios')
          : t('adminEvento.cancelado'),
      )
      // Depois de cancelar, volta à lista onde o evento aparece agora.
      navigate(group ? `${back}?separador=eventos` : '/organizador/eventos?separador=terminados')
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('adminEvento.erroCancelar'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="edit-event">
      <Link to={back} className="group-settings__back">
        {t('definicoes.voltar', { name: backLabel })}
      </Link>

      <header className="edit-event__header">
        <div className="edit-event__title-row">
          <h1 className="edit-event__title">{t('editarEvento.titulo', { title: event.title })}</h1>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="edit-event__muted">
          {tc(inscritos, 'editarEvento.estudantes.um', 'editarEvento.estudantes.varios')}{' '}
          <Link to={organizerEventPath(event.id)}>{t('editarEvento.verPagina')}</Link>
        </p>
      </header>

      {alertActive && (
        <p className="edit-event__banner">
          <Info size={16} strokeWidth={2.25} aria-hidden="true" />
          {t('editarEvento.banner')}
        </p>
      )}

      <form className="edit-event__layout" noValidate onSubmit={save}>
        <div className="edit-event__main">
          <Card as="section" aria-labelledby="editar-evento-dados" className="edit-event__card">
            <h2 id="editar-evento-dados" className="edit-event__card-title">
              {t('editarEvento.dados')}
            </h2>

            <div className="edit-event__row edit-event__row--title">
              <Input
                id={fieldId('title')}
                label={t('formEventoAdmin.titulo')}
                required
                value={form.title}
                error={shown('title')}
                onChange={(change) => update('title', change.target.value)}
              />
              <Select
                id={fieldId('status')}
                label={t('adminEventos.colEstado')}
                options={statusOptions}
                value={form.status}
                disabled={event.status === 'pendente'}
                error={shown('status')}
                onChange={(change) => update('status', change.target.value as EdicaoForm['status'])}
              />
            </div>

            <div className="edit-event__row edit-event__row--3">
              <Input
                id={fieldId('date')}
                label={t('eventoGrupo.data')}
                required
                type="date"
                value={form.date}
                error={shown('date')}
                onChange={(change) => update('date', change.target.value)}
              />
              <fieldset className="edit-event__times">
                <legend className="field__label">
                  {t('editarEvento.horario')}
                </legend>
                <div className="edit-event__times-inputs">
                  <input
                    id={fieldId('start')}
                    type="time"
                    className="field__control"
                    aria-label={t('formEventoAdmin.horaInicio')}
                    aria-invalid={shown('start') ? true : undefined}
                    value={form.start}
                    onChange={(change) => update('start', change.target.value)}
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    id={fieldId('end')}
                    type="time"
                    className="field__control"
                    aria-label={t('formEventoAdmin.horaFim')}
                    aria-invalid={shown('end') ? true : undefined}
                    value={form.end}
                    onChange={(change) => update('end', change.target.value)}
                  />
                </div>
                {(shown('start') || shown('end')) && (
                  <span className="field__error" role="alert">
                    {shown('start') ?? shown('end')}
                  </span>
                )}
              </fieldset>
              <Input
                id={fieldId('capacity')}
                label={tc(inscritos, 'editarEvento.lotacao.um', 'editarEvento.lotacao.varios')}
                type="number"
                inputMode="numeric"
                min={Math.max(1, inscritos)}
                step={1}
                value={form.capacity}
                error={shown('capacity')}
                hint={free !== null ? tc(free, 'editarEvento.livres.um', 'editarEvento.livres.varios', { count: free, capacity }) : undefined}
                onChange={(change) => update('capacity', change.target.value)}
              />
            </div>

            <Select
              id={fieldId('locationId')}
              label={t('editarEvento.sala')}
              required
              placeholder={t('eventoGrupo.selecionarSala')}
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              onChange={(change) => update('locationId', change.target.value)}
            />

            <Textarea
              label={t('editarEvento.descricao')}
              rows={3}
              value={form.description}
              onChange={(change) => update('description', change.target.value)}
            />
          </Card>

          <div className="edit-event__actions">
            {event.status !== 'concluido' && (
              <Button type="button" variant="danger" onClick={() => setCancelOpen(true)}>
                {t('adminEvento.cancelarEvento')}
              </Button>
            )}
            <div className="edit-event__actions-end">
              <Button type="button" variant="secondary" disabled={busy || !dirty} onClick={discard}>
                {t('editarEvento.descartar')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t('formEventoAdmin.guardarAlteracoes')}
              </Button>
            </div>
          </div>
        </div>

        <Card as="section" aria-labelledby="editar-evento-impacto" className="edit-event__aside">
          <h2 id="editar-evento-impacto" className="edit-event__card-title">
            {t('editarEvento.impacto')}
          </h2>
          <dl className="edit-event__facts">
            <div>
              <dt>{t('adminEvento.inscritos')}</dt>
              <dd>{inscritos}</dd>
            </div>
            <div>
              <dt>{t('adminEvento.listaEspera')}</dt>
              <dd>{counts.listaEspera}</dd>
            </div>
            <div>
              <dt>{t('editarEvento.alerta')}</dt>
              <dd>
                <Badge tone={alertActive ? 'success' : 'warning'}>{alertActive ? t('estadoConta.ativo') : t('estadoConta.inativo')}</Badge>
              </dd>
            </div>
          </dl>
          <Toggle label={t('editarEvento.email')} checked={email} onChange={(change) => setEmail(change.target.checked)} />
          {logistic && alertActive && inscritos + counts.listaEspera > 0 && (
            <p className="edit-event__impact" role="status">
              {tc(inscritos + counts.listaEspera, 'editarEvento.aoGuardar.um', 'editarEvento.aoGuardar.varios')}
            </p>
          )}
        </Card>
      </form>

      <CancelEventModal
        event={event}
        open={cancelOpen}
        inscritos={inscritos}
        listaEspera={counts.listaEspera}
        busy={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={confirmCancel}
      />
    </div>
  )
}

/** Página de edição de um evento do organizador. */
function EditEventPage() {
  const { eventId = '' } = useParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const found = db?.events.find((item) => item.id === eventId)
  // Só o autor pode editar; os outros veem 404.
  const event = found && user && isOwnEvent(user, found) ? found : null
  const { t } = useLanguage()
  useDocumentTitle(event ? t('editarEvento.tituloPagina', { title: event.title }) : t('adminEventos.editarEvento'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="edit-event__muted">{t('detalheEvento.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="edit-event__muted">{t('comum.aCarregar')}</p>
  if (!event) return <NotFoundPage />
  // Rascunhos continuam no formulário de criação.
  if (event.status === 'rascunho') {
    return <Navigate to={`/organizador/eventos/novo?rascunho=${encodeURIComponent(event.id)}`} replace />
  }
  if (event.status === 'cancelado') {
    return (
      <div className="edit-event">
        <Link to="/organizador/eventos" className="group-settings__back">
          {t('editarEvento.voltarMeus')}
        </Link>
        <h1 className="edit-event__title">{event.title}</h1>
        <p className="edit-event__muted">{t('editarEvento.foiCancelado')}</p>
      </div>
    )
  }

  return <EditEventForm key={event.id} db={db} user={user} event={event} group={grupoDoEvento(db, user, event.id)} />
}

export default EditEventPage
