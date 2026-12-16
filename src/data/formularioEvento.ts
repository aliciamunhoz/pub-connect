import type { AcademicEvent, AppData, EventType } from '../types'
import { EVENT_TYPE_LABELS } from './utils'
import { t } from '../i18n/translate'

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
  // Getter: o rótulo segue o idioma atual (o tipo gravado no evento continua em português).
  get label() {
    return t(`tipoEvento.${value}`)
  },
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

  if (!form.title.trim()) errors.title = t('formEventoAdmin.erroTitulo')
  else if (form.title.trim().length < 3) errors.title = t('formEventoAdmin.erroTituloCurto')

  if (!form.type) errors.type = t('formEvento.erroTipo')

  // A capacidade vem do input como texto.
  const capacity = Number(form.capacity)
  if (!form.capacity.trim()) errors.capacity = t('formEvento.erroCapacidade')
  else if (!Number.isInteger(capacity) || capacity <= 0) errors.capacity = t('formEventoAdmin.erroCapacidadeInteiro')

  if (!form.date) errors.date = t('formEventoAdmin.erroData')
  else if (form.date < today.date) errors.date = t('formEventoAdmin.erroDataPassada')

  if (!form.start) errors.start = t('formEventoAdmin.erroInicio')
  // Num evento para hoje, a hora de início não pode já ter passado.
  else if (form.date === today.date && form.start < today.time) errors.start = t('formEventoAdmin.erroInicioPassou')

  if (!form.end) errors.end = t('formEvento.erroFim')
  // Só compara as horas quando a de início está preenchida.
  else if (form.start && form.end <= form.start) errors.end = t('formEventoAdmin.erroFim')

  if (!form.locationId) errors.locationId = t('formGrupo.erroLocal')
  else {
    const conflict = conflitoDeLocal(db, form)
    if (conflict) errors.locationId = t('formEventoAdmin.erroLocalReservado', { title: conflict.title })
  }

  if (!form.description.trim()) errors.description = t('formEventoAdmin.erroDescricao')

  return errors
}

/** Lista de verificação mostrada ao lado do formulário (o que já está completo). */
export function checklistEvento(errors: ErrosEvento, hasCover: boolean) {
  // A capa é recomendada, mas não obrigatória: aparece na lista sem bloquear a submissão.
  return [
    { id: 'titulo', label: t('formEvento.checkTitulo'), done: !errors.title && !errors.type },
    { id: 'data', label: t('formEvento.checkData'), done: !errors.date && !errors.start && !errors.end },
    { id: 'local', label: t('formEvento.checkLocal'), done: !errors.locationId },
    { id: 'descricao', label: t('formEvento.checkDescricao'), done: !errors.description },
    { id: 'capa', label: t('formEvento.checkCapa'), done: hasCover },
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
