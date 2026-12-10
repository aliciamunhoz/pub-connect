import type { AcademicEvent, AppData, EventType } from '../types'
import { EVENT_TYPE_LABELS } from './utils'

/** Formulário de criação de evento do organizador. Todos os campos são texto, tal como vêm dos inputs. */
export type EventoForm = {
  title: string
  type: EventType | ''
  capacity: string
  date: string
  start: string
  end: string
  locationId: string
  description: string
  requiresValidation: boolean
  certificate: boolean
  reminder24h: boolean
}

/** Campos validados no formulário. */
export type CampoEvento = 'title' | 'type' | 'capacity' | 'date' | 'start' | 'end' | 'locationId' | 'description'

/** Mensagem de erro por campo. */
export type ErrosEvento = Partial<Record<CampoEvento, string>>

/** Campos obrigatórios para submeter à aprovação. */
export const CAMPOS_EVENTO: CampoEvento[] = [
  'title',
  'type',
  'capacity',
  'date',
  'start',
  'end',
  'locationId',
  'description',
]

/** Campos mínimos para guardar um rascunho. */
export const CAMPOS_RASCUNHO: CampoEvento[] = ['title', 'type', 'date']

/** Opções do select de tipo de evento. */
export const EVENT_TYPE_OPTIONS = (Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((value) => ({
  value,
  label: EVENT_TYPE_LABELS[value],
}))

/** Estados de evento que ocupam o local. */
const BOOKING_STATUS: AcademicEvent['status'][] = ['publicado', 'pendente']

/** Formulário vazio; `locationId` permite chegar já com um local escolhido (ex.: a partir do mapa). */
export function formularioVazio(locationId = ''): EventoForm {
  return {
    title: '',
    type: '',
    capacity: '',
    date: '',
    start: '',
    end: '',
    locationId,
    description: '',
    requiresValidation: true,
    certificate: true,
    reminder24h: true,
  }
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

/** Data (`AAAA-MM-DD`) e hora (`HH:MM`) atuais, para validar datas no passado. */
export function hojeLocal(reference = new Date()) {
  // Em texto, para comparar diretamente com os valores dos inputs `date` e `time`.
  return {
    date: `${reference.getFullYear()}-${pad(reference.getMonth() + 1)}-${pad(reference.getDate())}`,
    time: `${pad(reference.getHours())}:${pad(reference.getMinutes())}`,
  }
}

/** Outro evento publicado ou pendente no mesmo local e dia. */
export function conflitoDeLocal(db: AppData, form: EventoForm): AcademicEvent | null {
  if (!form.locationId || !form.date) return null
  return (
    db.events.find(
      (event) =>
        event.locationId === form.locationId &&
        BOOKING_STATUS.includes(event.status) &&
        // Conflito: o mesmo local já tem um evento publicado ou pendente nesse dia.
        event.date.slice(0, 10) === form.date,
    ) ?? null
  )
}

/** Valida o formulário de evento: título, tipo, capacidade, data e horas, local disponível e descrição. */
export function validarEvento(db: AppData, form: EventoForm, reference = new Date()): ErrosEvento {
  const errors: ErrosEvento = {}
  const today = hojeLocal(reference)

  if (!form.title.trim()) errors.title = 'Erro: indica o título do evento'
  else if (form.title.trim().length < 3) errors.title = 'Erro: o título tem de ter pelo menos 3 caracteres'

  if (!form.type) errors.type = 'Erro: seleciona o tipo de evento'

  // A capacidade vem do input como texto.
  const capacity = Number(form.capacity)
  if (!form.capacity.trim()) errors.capacity = 'Erro: indica a capacidade'
  else if (!Number.isInteger(capacity) || capacity <= 0) errors.capacity = 'Erro: a capacidade tem de ser um número inteiro positivo'

  if (!form.date) errors.date = 'Erro: indica a data do evento'
  else if (form.date < today.date) errors.date = 'Erro: a data não pode ser anterior a hoje'

  if (!form.start) errors.start = 'Erro: indica a hora de início'
  // Num evento para hoje, a hora de início não pode já ter passado.
  else if (form.date === today.date && form.start < today.time) errors.start = 'Erro: a hora de início já passou'

  if (!form.end) errors.end = 'Erro: indica a hora de fim'
  // Só compara as horas quando a de início está preenchida.
  else if (form.start && form.end <= form.start) errors.end = 'Erro: o fim tem de ser depois do início'

  if (!form.locationId) errors.locationId = 'Erro: seleciona o local'
  else {
    const conflict = conflitoDeLocal(db, form)
    if (conflict) errors.locationId = `Erro: o local já está reservado nesse dia (${conflict.title})`
  }

  if (!form.description.trim()) errors.description = 'Erro: descreve o evento'

  return errors
}

/** Lista de verificação mostrada ao lado do formulário (o que já está completo). */
export function checklistEvento(errors: ErrosEvento, hasCover: boolean) {
  // A capa é recomendada, mas não obrigatória: aparece na lista sem bloquear a submissão.
  return [
    { id: 'titulo', label: 'Título e tipo', done: !errors.title && !errors.type },
    { id: 'data', label: 'Data válida', done: !errors.date && !errors.start && !errors.end },
    { id: 'local', label: 'Local disponível', done: !errors.locationId },
    { id: 'descricao', label: 'Descrição', done: !errors.description },
    { id: 'capa', label: 'Imagem de capa', done: hasCover },
  ]
}

/** Preenche o formulário a partir de um rascunho existente. */
export function formularioDoEvento(event: AcademicEvent): EventoForm {
  return {
    title: event.title,
    type: event.type,
    capacity: event.capacity === null ? '' : String(event.capacity),
    date: event.date.slice(0, 10),
    start: event.date.slice(11, 16),
    end: event.endTime ?? '',
    locationId: event.locationId ?? '',
    description: event.description,
    requiresValidation: event.requiresValidation ?? true,
    certificate: event.certificate,
    reminder24h: event.reminder24h ?? true,
  }
}
