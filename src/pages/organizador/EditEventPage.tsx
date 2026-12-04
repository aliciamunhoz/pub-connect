import { useState } from 'react'
import type { FormEvent } from 'react'
import { Info } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { EVENT_STATUS } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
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
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerEventPath, organizerGroupPath } from '../../routeTable'
import type { AcademicEvent, AppData, Group, User } from '../../types'
import { formatDate } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './EditGroupPage.css'
import './EditEventPage.css'

type EditProps = {
  db: AppData
  user: User
  event: AcademicEvent
  group: Group | null
}

const fieldId = (field: CampoEdicao) => `editar-evento-${field}`

function plural(count: number, one: string, many: string) {
  return count === 1 ? one : many.replace('{n}', String(count))
}

function EditEventForm({ db, user, event, group }: EditProps) {
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState<EdicaoForm>(() => formularioDeEdicao(event))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState(true)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonTried, setReasonTried] = useState(false)
  const [notify, setNotify] = useState(true)
  const [includeReason, setIncludeReason] = useState(true)

  const back = group ? organizerGroupPath(group.id, 'gerir') : '/organizador/eventos'
  const backLabel = group ? group.name : 'Os meus eventos'
  const counts = contagemDoEvento(db, event.id)
  const inscritos = counts.confirmados + counts.pendentes
  const errors = validarEdicao(db, event, form)
  const shown = (field: CampoEdicao) => (tried ? errors[field] : undefined)
  const capacity = Number(form.capacity)
  const free = Number.isInteger(capacity) && capacity > 0 ? Math.max(0, capacity - inscritos) : null
  const logistic = mudancasLogisticas(event, form)
  const alertActive = event.status === 'publicado'
  const dirty = JSON.stringify(form) !== JSON.stringify(formularioDeEdicao(event))
  const locationOptions = db.locations
    .filter((location) => ['edificios', 'salas', 'bibliotecas', 'estudo'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
  const statusOptions =
    event.status === 'pendente'
      ? [{ value: 'pendente', label: 'Em revisão pela administração' }]
      : [
          { value: 'publicado', label: 'Publicado (visível)' },
          { value: 'concluido', label: 'Concluído' },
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
      toast.info('Corrige os campos assinalados antes de guardar.')
      return
    }
    if (!dirty) {
      toast.info('Não há alterações para guardar.')
      return
    }
    setBusy(true)
    try {
      const { event: updated, alerted } = await editarEvento(user.id, event.id, form, email)
      setForm(formularioDeEdicao(updated))
      setTried(false)
      toast.success(
        alerted > 0
          ? `Alterações guardadas. ${plural(alerted, '1 inscrito foi avisado.', '{n} inscritos foram avisados.')}`
          : 'Alterações guardadas',
      )
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar as alterações.')
    } finally {
      setBusy(false)
    }
  }

  const discard = () => {
    setForm(formularioDeEdicao(event))
    setTried(false)
    toast.info('Alterações descartadas')
  }

  const confirmCancel = async () => {
    setReasonTried(true)
    if (!reason.trim()) {
      document.getElementById('cancelar-motivo')?.focus()
      return
    }
    setBusy(true)
    try {
      const count = await cancelarEvento(user.id, event.id, reason, { notificar: notify, incluirMotivo: includeReason })
      setCancelOpen(false)
      toast.success(
        count > 0
          ? `Evento cancelado. ${plural(count, '1 inscrito foi avisado.', '{n} inscritos foram avisados.')}`
          : 'Evento cancelado',
      )
      navigate(group ? `${back}?separador=eventos` : '/organizador/eventos?separador=terminados')
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível cancelar o evento.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="edit-event">
      <Link to={back} className="group-settings__back">
        ← Voltar a {backLabel}
      </Link>

      <header className="edit-event__header">
        <div className="edit-event__title-row">
          <h1 className="edit-event__title">Editar evento: {event.title}</h1>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="edit-event__muted">
          {plural(inscritos, '1 estudante inscrito.', '{n} estudantes inscritos.')}{' '}
          <Link to={organizerEventPath(event.id)}>Ver página do evento</Link>
        </p>
      </header>

      {alertActive && (
        <p className="edit-event__banner">
          <Info size={16} strokeWidth={2.25} aria-hidden="true" />
          Alterações à data, hora ou sala enviam um alerta automático a todos os inscritos.
        </p>
      )}

      <form className="edit-event__layout" noValidate onSubmit={save}>
        <div className="edit-event__main">
          <Card as="section" aria-labelledby="editar-evento-dados" className="edit-event__card">
            <h2 id="editar-evento-dados" className="edit-event__card-title">
              Dados do evento
            </h2>

            <div className="edit-event__row edit-event__row--title">
              <Input
                id={fieldId('title')}
                label="Título do evento"
                required
                value={form.title}
                error={shown('title')}
                onChange={(change) => update('title', change.target.value)}
              />
              <Select
                id={fieldId('status')}
                label="Estado"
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
                label="Data"
                required
                type="date"
                value={form.date}
                error={shown('date')}
                onChange={(change) => update('date', change.target.value)}
              />
              <fieldset className="edit-event__times">
                <legend className="field__label">
                  Horário *
                </legend>
                <div className="edit-event__times-inputs">
                  <input
                    id={fieldId('start')}
                    type="time"
                    className="field__control"
                    aria-label="Hora de início"
                    aria-invalid={shown('start') ? true : undefined}
                    value={form.start}
                    onChange={(change) => update('start', change.target.value)}
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    id={fieldId('end')}
                    type="time"
                    className="field__control"
                    aria-label="Hora de fim"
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
                label={`Lotação (${plural(inscritos, '1 inscrito', '{n} inscritos')})`}
                type="number"
                inputMode="numeric"
                min={Math.max(1, inscritos)}
                step={1}
                value={form.capacity}
                error={shown('capacity')}
                hint={free !== null ? `${capacity} lugares · ${plural(free, '1 vaga livre', '{n} vagas livres')}` : undefined}
                onChange={(change) => update('capacity', change.target.value)}
              />
            </div>

            <Select
              id={fieldId('locationId')}
              label="Sala / localização"
              required
              placeholder="Selecionar sala"
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              onChange={(change) => update('locationId', change.target.value)}
            />

            <Textarea
              label="Descrição e requisitos"
              rows={3}
              value={form.description}
              onChange={(change) => update('description', change.target.value)}
            />
          </Card>

          <div className="edit-event__actions">
            {event.status !== 'concluido' && (
              <Button type="button" variant="danger" onClick={() => setCancelOpen(true)}>
                Cancelar evento
              </Button>
            )}
            <div className="edit-event__actions-end">
              <Button type="button" variant="secondary" disabled={busy || !dirty} onClick={discard}>
                Descartar
              </Button>
              <Button type="submit" disabled={busy}>
                Guardar alterações
              </Button>
            </div>
          </div>
        </div>

        <Card as="section" aria-labelledby="editar-evento-impacto" className="edit-event__aside">
          <h2 id="editar-evento-impacto" className="edit-event__card-title">
            Impacto das alterações
          </h2>
          <dl className="edit-event__facts">
            <div>
              <dt>Inscritos</dt>
              <dd>{inscritos}</dd>
            </div>
            <div>
              <dt>Lista de espera</dt>
              <dd>{counts.listaEspera}</dd>
            </div>
            <div>
              <dt>Alerta automático</dt>
              <dd>
                <Badge tone={alertActive ? 'success' : 'warning'}>{alertActive ? 'Ativo' : 'Inativo'}</Badge>
              </dd>
            </div>
          </dl>
          <Toggle label="Enviar também por email" checked={email} onChange={(change) => setEmail(change.target.checked)} />
          {logistic && alertActive && inscritos + counts.listaEspera > 0 && (
            <p className="edit-event__impact" role="status">
              Ao guardar, {plural(inscritos + counts.listaEspera, '1 pessoa recebe', '{n} pessoas recebem')} um alerta com a
              nova data, hora ou sala.
            </p>
          )}
        </Card>
      </form>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        icon="!"
        title="Cancelar evento?"
        className="edit-event__modal"
        description={`O evento “${event.title}” (${formatDate(event.date)}) passa para Cancelados. ${
          inscritos > 0 ? `${plural(inscritos, 'O inscrito será avisado', 'Os {n} inscritos serão avisados')} se mantiveres a opção ativa. ` : ''
        }Esta ação não pode ser anulada.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)}>
              Manter evento
            </Button>
            <Button variant="danger" disabled={busy} onClick={confirmCancel}>
              Sim, cancelar evento
            </Button>
          </>
        }
      >
        <div className="edit-event__modal-body">
          <Textarea
            id="cancelar-motivo"
            label="Motivo do cancelamento"
            required
            rows={3}
            placeholder="Ex.: Indisponibilidade do orador convidado…"
            value={reason}
            error={reasonTried && !reason.trim() ? 'Erro: indica o motivo do cancelamento' : undefined}
            onChange={(change) => setReason(change.target.value)}
          />
          <Checkbox
            label="Notificar os inscritos (app + email)"
            checked={notify}
            onChange={(change) => setNotify(change.target.checked)}
          />
          <Checkbox
            label="Incluir o motivo na notificação"
            checked={includeReason}
            disabled={!notify}
            onChange={(change) => setIncludeReason(change.target.checked)}
          />
        </div>
      </Modal>
    </div>
  )
}

function EditEventPage() {
  const { eventId = '' } = useParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const found = db?.events.find((item) => item.id === eventId)
  const event = found && user && isOwnEvent(user, found) ? found : null
  useDocumentTitle(event ? `Editar · ${event.title}` : 'Editar evento')

  if (error) return <p className="edit-event__muted">Não foi possível carregar o evento: {error}</p>
  if (!db || !user) return <p className="edit-event__muted">A carregar…</p>
  if (!event) return <NotFoundPage />
  if (event.status === 'rascunho') {
    return <Navigate to={`/organizador/eventos/novo?rascunho=${encodeURIComponent(event.id)}`} replace />
  }
  if (event.status === 'cancelado') {
    return (
      <div className="edit-event">
        <Link to="/organizador/eventos" className="group-settings__back">
          ← Voltar a Os meus eventos
        </Link>
        <h1 className="edit-event__title">{event.title}</h1>
        <p className="edit-event__muted">Este evento foi cancelado e já não pode ser editado.</p>
      </div>
    )
  }

  return <EditEventForm key={event.id} db={db} user={user} event={event} group={grupoDoEvento(db, user, event.id)} />
}

export default EditEventPage
