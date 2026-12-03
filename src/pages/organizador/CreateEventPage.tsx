import { useState } from 'react'
import type { FormEvent } from 'react'
import { Image } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { EVENT_TYPE_TONE } from '../../components/ui/status'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import {
  CAMPOS_EVENTO,
  CAMPOS_RASCUNHO,
  EVENT_TYPE_OPTIONS,
  checklistEvento,
  formularioVazio,
  hojeLocal,
  validarEvento,
} from '../../data/formularioEvento'
import type { CampoEvento, ErrosEvento, EventoForm } from '../../data/formularioEvento'
import { criarEvento } from '../../data/organizador'
import { useDb } from '../../data/useDb'
import { EVENT_TYPE_LABELS } from '../../data/utils'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData } from '../../types'
import { formatDate, joinMeta } from '../../utils/format'
import '../../components/events/EventCard.css'
import './CreateEventPage.css'

type Touched = Partial<Record<CampoEvento, boolean>>

const fieldId = (field: CampoEvento) => `evento-${field}`

function focusFirst(errors: ErrosEvento, fields: CampoEvento[]) {
  const first = fields.find((field) => errors[field])
  if (first) document.getElementById(fieldId(first))?.focus()
}

function EventPreview({ db, form }: { db: AppData; form: EventoForm }) {
  const location = db.locations.find((item) => item.id === form.locationId)
  const when = form.date ? joinMeta(formatDate(`${form.date}T00:00`), form.start || null) : 'Data · hora'

  return (
    <div className="create-event__preview card">
      <div className="event-card__image" aria-hidden="true">
        <Image size={28} strokeWidth={2} />
        <span>Imagem do evento</span>
      </div>
      <Chip tone={form.type ? EVENT_TYPE_TONE[form.type] : 'neutral'} className="event-card__type">
        {form.type ? EVENT_TYPE_LABELS[form.type] : 'Tipo'}
      </Chip>
      <p className="event-card__title">{form.title.trim() || 'Título do evento'}</p>
      <p className="event-card__meta">{when}</p>
      <p className="event-card__meta">{location?.name ?? 'Local'}</p>
      <p className="event-card__capacity">Vagas: {form.capacity.trim() ? `0/${form.capacity.trim()}` : '—'}</p>
    </div>
  )
}

function CreateEventPage() {
  useDocumentTitle('Criar evento')
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const { user } = useSession()
  const { db, error } = useDb()
  const [form, setForm] = useState<EventoForm>(() => formularioVazio(params.get('local') ?? ''))
  const [touched, setTouched] = useState<Touched>({})
  const [submitted, setSubmitted] = useState<'rascunho' | 'submeter' | null>(null)
  const [busy, setBusy] = useState(false)

  if (error) return <p className="create-event__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="create-event__muted">A carregar…</p>

  const errors = validarEvento(db, form)
  const visibleFields = submitted === 'submeter' ? CAMPOS_EVENTO : submitted === 'rascunho' ? CAMPOS_RASCUNHO : []
  const shown = (field: CampoEvento) =>
    touched[field] || visibleFields.includes(field) ? errors[field] : undefined
  const checklist = checklistEvento(errors)
  const locationOptions = db.locations
    .filter((location) => ['edificios', 'salas'].includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
  const locationReady = form.locationId && form.date && !errors.locationId

  const update = <K extends keyof EventoForm>(key: K, value: EventoForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (key === 'date' || key === 'type' || key === 'locationId') setTouched((current) => ({ ...current, [key]: true }))
  }

  const blur = (field: CampoEvento) => () => setTouched((current) => ({ ...current, [field]: true }))

  const save = async (mode: 'rascunho' | 'submeter') => {
    setSubmitted(mode)
    const required = mode === 'submeter' ? CAMPOS_EVENTO : CAMPOS_RASCUNHO
    if (required.some((field) => errors[field])) {
      focusFirst(errors, required)
      toast.info(mode === 'submeter' ? 'Corrige os campos assinalados antes de submeter.' : 'Para guardar o rascunho indica pelo menos o título, o tipo e a data.')
      return
    }
    if (!form.type) return
    const location = db.locations.find((item) => item.id === form.locationId)
    const capacity = form.capacity.trim() ? Number(form.capacity) : null
    setBusy(true)
    try {
      await criarEvento(user.id, {
        title: form.title,
        type: form.type,
        date: `${form.date}T${form.start || '09:00'}`,
        endTime: form.end || undefined,
        location: location?.name,
        locationId: location?.id ?? null,
        capacity: capacity !== null && Number.isInteger(capacity) && capacity > 0 ? capacity : null,
        description: form.description,
        certificate: form.certificate,
        requiresValidation: form.requiresValidation,
        reminder24h: form.reminder24h,
        rascunho: mode === 'rascunho',
      })
      toast.success(mode === 'submeter' ? 'Evento submetido para aprovação' : 'Rascunho guardado')
      navigate(mode === 'submeter' ? '/organizador/eventos' : '/organizador/eventos?separador=rascunhos')
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar o evento.')
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save('submeter')
  }

  return (
    <div className="create-event">
      <nav className="create-event__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/organizador/eventos">Os meus eventos</Link>
          </li>
          <li aria-current="page">Criar evento</li>
        </ol>
      </nav>

      <header className="create-event__header">
        <h1 className="create-event__title">Criar evento</h1>
        <p className="create-event__muted">Os campos com * são obrigatórios</p>
      </header>

      <div className="create-event__layout">
        <Card as="section" aria-labelledby="criar-evento-info">
          <form className="create-event__form" noValidate onSubmit={submit}>
            <h2 id="criar-evento-info" className="create-event__card-title">
              Informação do evento
            </h2>

            <Input
              id={fieldId('title')}
              label="Título"
              required
              placeholder="Escreve o título do evento"
              value={form.title}
              error={shown('title')}
              onChange={(event) => update('title', event.target.value)}
              onBlur={blur('title')}
            />

            <div className="create-event__row create-event__row--2">
              <Select
                id={fieldId('type')}
                label="Tipo"
                required
                placeholder="Selecionar tipo"
                options={EVENT_TYPE_OPTIONS}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as EventoForm['type'])}
                onBlur={blur('type')}
              />
              <Input
                id={fieldId('capacity')}
                label="Capacidade"
                required
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder="Ex.: 80"
                value={form.capacity}
                error={shown('capacity')}
                onChange={(event) => update('capacity', event.target.value)}
                onBlur={blur('capacity')}
              />
            </div>

            <div className="create-event__row create-event__row--3">
              <Input
                id={fieldId('date')}
                label="Data"
                required
                type="date"
                min={hojeLocal().date}
                value={form.date}
                error={shown('date')}
                onChange={(event) => update('date', event.target.value)}
                onBlur={blur('date')}
              />
              <Input
                id={fieldId('start')}
                label="Início"
                required
                type="time"
                value={form.start}
                error={shown('start')}
                onChange={(event) => update('start', event.target.value)}
                onBlur={blur('start')}
              />
              <Input
                id={fieldId('end')}
                label="Fim"
                required
                type="time"
                value={form.end}
                error={shown('end')}
                onChange={(event) => update('end', event.target.value)}
                onBlur={blur('end')}
              />
            </div>

            <Select
              id={fieldId('locationId')}
              label="Local"
              required
              placeholder="Selecionar local"
              options={locationOptions}
              value={form.locationId}
              error={shown('locationId')}
              hint={locationReady ? 'Disponível na data e hora escolhidas' : 'Locais do mapa do campus'}
              onChange={(event) => update('locationId', event.target.value)}
              onBlur={blur('locationId')}
            />

            <Textarea
              id={fieldId('description')}
              label="Descrição"
              required
              rows={3}
              placeholder="Descreve o evento…"
              value={form.description}
              error={shown('description')}
              onChange={(event) => update('description', event.target.value)}
              onBlur={blur('description')}
            />

            <fieldset className="create-event__options">
              <legend className="create-event__legend">Opções</legend>
              <Toggle
                label="Inscrições requerem validação do organizador"
                checked={form.requiresValidation}
                onChange={(event) => update('requiresValidation', event.target.checked)}
              />
              <Toggle
                label="Emitir certificado de participação"
                checked={form.certificate}
                onChange={(event) => update('certificate', event.target.checked)}
              />
              <Toggle
                label="Enviar lembrete 24 h antes"
                checked={form.reminder24h}
                onChange={(event) => update('reminder24h', event.target.checked)}
              />
            </fieldset>

            <div className="create-event__actions">
              <Link to="/organizador/eventos" className="btn btn--link btn--md">
                Cancelar
              </Link>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => save('rascunho')}>
                Guardar rascunho
              </Button>
              <Button type="submit" disabled={busy}>
                Submeter para aprovação
              </Button>
            </div>
          </form>
        </Card>

        <div className="create-event__aside">
          <Card as="section" aria-labelledby="criar-evento-preview">
            <h2 id="criar-evento-preview" className="create-event__card-title">
              Pré-visualização
            </h2>
            <EventPreview db={db} form={form} />
          </Card>

          <Card as="section" aria-labelledby="criar-evento-checklist">
            <h2 id="criar-evento-checklist" className="create-event__card-title">
              Checklist
            </h2>
            <ul className="create-event__checklist">
              {checklist.map((item) => (
                <li key={item.id} className={item.done ? 'is-done' : undefined}>
                  <span className="create-event__check" aria-hidden="true" />
                  {item.label}
                  <span className="sr-only">{item.done ? ' — concluído' : ' — por completar'}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default CreateEventPage
