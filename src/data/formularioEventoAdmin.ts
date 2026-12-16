import type { AcademicEvent, AppData, EventCover, EventType, Registration, User } from '../types'
import { conflitoNoDia, localDoEvento } from './eventosNucleo'
import { hojeLocal } from './formularioEvento'
import { interessadosEm } from './formularioOportunidade'
import { loadDb, saveDb } from './store'
import { EVENT_TYPE_LABELS, pushNotification, requireRole, uniqueId } from './utils'
import { formatDate, formatTime } from '../utils/format'
import { t } from '../i18n/translate'

/**
 * Formulário de evento do administrador (mais completo do que o do organizador: organizador, público-alvo, prazo de inscrição, …).
 */
export type EventoAdminForm = {
  type: EventType | ''
  organizer: string
  title: string
  description: string
  date: string
  start: string
  end: string
  locationId: string
  capacity: string
  deadlineDate: string
  deadlineTime: string
  audience: string[]
  requiresValidation: boolean
  notify: boolean
}

/** Campos validados no formulário do administrador. */
export type CampoEventoAdmin =
  | 'type'
  | 'organizer'
  | 'title'
  | 'description'
  | 'date'
  | 'start'
  | 'end'
  | 'locationId'
  | 'capacity'
  | 'deadline'

/** Mensagem de erro por campo. */
export type ErrosEventoAdmin = Partial<Record<CampoEventoAdmin, string>>

/** Campos obrigatórios para publicar. */
export const CAMPOS_EVENTO_ADMIN: CampoEventoAdmin[] = [
  'type',
  'organizer',
  'title',
  'description',
  'date',
  'start',
  'end',
  'locationId',
  'capacity',
  'deadline',
]

/** Campos validados ao guardar um rascunho. */
export const CAMPOS_RASCUNHO_ADMIN: CampoEventoAdmin[] = ['type', 'organizer', 'title', 'date', 'start', 'end', 'deadline']

/** Opção do público-alvo que substitui a escolha de cursos individuais. */
export const TODOS_OS_CURSOS_EVENTO = 'Todos os cursos'

/** Cursos que podem ser escolhidos individualmente no público-alvo. */
const CURSOS_EVENTO = ['Eng. Informática', 'Gestão']

/** Chips do público-alvo. */
export const PUBLICO_EVENTO = [TODOS_OS_CURSOS_EVENTO, ...CURSOS_EVENTO, 'Estudantes internacionais', 'Docentes']

/** Interesse associado a cada tipo, usado para avisar estudantes interessados. */
const INTERESSE_POR_TIPO: Record<EventType, string> = {
  workshop: 'Tecnologia',
  palestra: 'Empreendedorismo',
  jornada: 'Investigação',
  'feira-emprego': 'Empreendedorismo',
  cultural: 'Cultura',
  desportiva: 'Desporto',
}

/** Categorias de local que podem receber eventos. */
const LOCAL_CATEGORIES = ['edificios', 'salas', 'bibliotecas', 'estudo', 'cantinas']

/** Estados de inscrição que contam como ativos. */
const ACTIVE: Registration['status'][] = ['pendente', 'confirmada', 'lista-espera']

/** Formulário vazio para um novo evento. */
export function formularioEventoAdminVazio(): EventoAdminForm {
  return {
    type: '',
    organizer: '',
    title: '',
    description: '',
    date: '',
    start: '',
    end: '',
    locationId: '',
    capacity: '',
    deadlineDate: '',
    deadlineTime: '',
    audience: [TODOS_OS_CURSOS_EVENTO],
    requiresValidation: true,
    notify: true,
  }
}

/** Preenche o formulário a partir de um evento existente. */
export function formularioDoEventoAdmin(event: AcademicEvent): EventoAdminForm {
  return {
    type: event.type,
    organizer: event.organizer,
    title: event.title,
    description: event.description,
    date: event.date.slice(0, 10),
    start: event.date.slice(11, 16),
    end: event.endTime ?? '',
    locationId: event.locationId ?? '',
    capacity: event.capacity === null ? '' : String(event.capacity),
    deadlineDate: event.registrationDeadline?.slice(0, 10) ?? '',
    deadlineTime: event.registrationDeadline?.slice(11, 16) ?? '',
    audience: event.audience?.length ? event.audience : [TODOS_OS_CURSOS_EVENTO],
    requiresValidation: event.requiresValidation ?? true,
    notify: true,
  }
}

/** Liga ou desliga um chip do público-alvo. "Todos os cursos" e os cursos individuais excluem-se mutuamente. */
export function alternarPublicoEvento(current: string[], option: string): string[] {
  if (current.includes(option)) return current.filter((item) => item !== option)
  if (option === TODOS_OS_CURSOS_EVENTO) return [...current.filter((item) => !CURSOS_EVENTO.includes(item)), option]
  if (CURSOS_EVENTO.includes(option)) return [...current.filter((item) => item !== TODOS_OS_CURSOS_EVENTO), option]
  return [...current, option]
}

/** Entidades que podem organizar eventos, ordenadas alfabeticamente. */
export function organizadoresDisponiveis(db: AppData): string[] {
  const names = new Set<string>()
  for (const user of db.users) if (user.role === 'organizador' && user.status === 'ativo') names.add(user.entity)
  for (const event of db.events) names.add(event.organizer)
  names.add('Serviços Académicos')
  return [...names].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt'))
}

/** Locais do mapa que podem receber eventos, para o select. */
export function locaisParaEventos(db: AppData): { value: string; label: string }[] {
  return db.locations
    .filter((location) => LOCAL_CATEGORIES.includes(location.category))
    .map((location) => ({ value: location.id, label: location.name }))
}

/** Interesse usado para avisar estudantes: o do evento, se existir, senão o associado ao tipo. */
export function interesseDoEvento(form: EventoAdminForm, event?: AcademicEvent): string {
  if (event?.interests?.length && (!form.type || form.type === event.type)) return event.interests[0]
  return form.type ? INTERESSE_POR_TIPO[form.type] : ''
}

/** Quantos estudantes têm esse interesse. */
export function contagemInteressados(db: AppData, interest: string, skip: Set<string> = new Set()): number {
  // Sem ninguém a excluir é o mesmo que contar todos os estudantes com o interesse.
  return skip.size === 0 ? interessadosEm(db, interest) : interessadosAAvisar(db, interest, skip).length
}

/**
 * Estudantes ativos com o interesse que vão receber a recomendação, sem os que estão em `skip`
 * (na edição, os inscritos, que já recebem o aviso da alteração). Usado na gravação e na confirmação.
 */
export function interessadosAAvisar(db: AppData, interest: string, skip: Set<string>): string[] {
  return db.users
    .filter(
      (user) =>
        user.role === 'estudante' && user.status === 'ativo' && !skip.has(user.id) && (user.interests ?? []).includes(interest),
    )
    .map((user) => user.id)
}

/**
 * Valida o formulário do administrador, incluindo datas no futuro, prazo de inscrição antes do evento e local livre.
 */
export function validarEventoAdmin(
  db: AppData,
  form: EventoAdminForm,
  event?: AcademicEvent,
  reference = new Date(),
): ErrosEventoAdmin {
  const errors: ErrosEventoAdmin = {}
  const today = hojeLocal(reference)
  const before = event ? formularioDoEventoAdmin(event) : null

  if (!form.type) errors.type = t('formEventoAdmin.erroTipo')
  if (!form.organizer.trim()) errors.organizer = t('formEventoAdmin.erroOrganizador')

  if (!form.title.trim()) errors.title = t('formEventoAdmin.erroTitulo')
  else if (form.title.trim().length < 3) errors.title = t('formEventoAdmin.erroTituloCurto')

  if (!form.description.trim()) errors.description = t('formEventoAdmin.erroDescricao')

  const dateChanged = !before || before.date !== form.date
  if (!form.date) errors.date = t('formEventoAdmin.erroData')
  else if (dateChanged && form.date < today.date) errors.date = t('formEventoAdmin.erroDataPassada')

  if (!form.start) errors.start = t('formEventoAdmin.erroInicio')
  else if (dateChanged && form.date === today.date && form.start < today.time) errors.start = t('formEventoAdmin.erroInicioPassou')

  if (form.end && form.start && form.end <= form.start) errors.end = t('formEventoAdmin.erroFim')

  if (!form.locationId) errors.locationId = t('formEventoAdmin.erroLocal')
  else if (form.date && (!before || before.locationId !== form.locationId || before.date !== form.date)) {
    const conflict = conflitoNoDia(db, form.locationId, form.date, event?.id)
    if (conflict) errors.locationId = t('formEventoAdmin.erroLocalReservado', { title: conflict.title })
  }

  const capacity = Number(form.capacity)
  const taken = event ? (event.registered ?? 0) : 0
  if (!form.capacity.trim()) errors.capacity = t('formEventoAdmin.erroCapacidade')
  else if (!Number.isInteger(capacity) || capacity <= 0) errors.capacity = t('formEventoAdmin.erroCapacidadeInteiro')
  else if (capacity < taken) errors.capacity = t('formEventoAdmin.erroCapacidadeMenor', { count: taken })

  if (form.deadlineDate || form.deadlineTime) {
    const deadline = `${form.deadlineDate}T${form.deadlineTime || '23:59'}`
    const changed = !before || before.deadlineDate !== form.deadlineDate || before.deadlineTime !== form.deadlineTime
    if (!form.deadlineDate) errors.deadline = t('formEventoAdmin.erroPrazo')
    else if (form.date && form.start && deadline > `${form.date}T${form.start}`) {
      errors.deadline = t('formEventoAdmin.erroPrazoDepois')
    } else if (changed && deadline < `${today.date}T${today.time}`) errors.deadline = t('formEventoAdmin.erroPrazoPassado')
  }

  return errors
}

/** Linha de resumo da pré-visualização (data, hora, local e vagas). */
export function metaDoEventoAdmin(db: AppData, form: EventoAdminForm, registered = 0): string {
  const capacity = form.capacity.trim()
  return [
    form.date ? formatDate(`${form.date}T00:00`) : t('formEventoAdmin.metaData'),
    form.start || t('formEventoAdmin.metaHora'),
    localDoEvento(db, form.locationId) || t('formEventoAdmin.metaLocal'),
    t('formEventoAdmin.metaInscritos', { registered, capacity: capacity || '—' }),
  ].join(' · ')
}

/** Converte o formulário (texto) nos campos do evento. */
function camposDoFormulario(db: AppData, form: EventoAdminForm, interest: string) {
  if (!form.type) throw new Error(t('erro.escolheTipoEvento'))
  const capacity = Number(form.capacity)
  return {
    title: form.title.trim(),
    type: form.type,
    typeLabel: EVENT_TYPE_LABELS[form.type],
    organizer: form.organizer.trim(),
    description: form.description.trim(),
    date: `${form.date}T${form.start}`,
    endTime: form.end || undefined,
    locationId: form.locationId || null,
    location: localDoEvento(db, form.locationId) || null,
    capacity: Number.isInteger(capacity) && capacity > 0 ? capacity : null,
    registrationDeadline: form.deadlineDate ? `${form.deadlineDate}T${form.deadlineTime || '23:59'}` : undefined,
    audience: form.audience,
    requiresValidation: form.requiresValidation,
    interests: interest ? [interest] : [],
  }
}

/** Envia uma recomendação aos estudantes com o interesse, exceto os de `skip`. Devolve quantos foram avisados. */
function avisarInteressados(db: AppData, event: AcademicEvent, interest: string, skip: Set<string>): number {
  const recipients = interessadosAAvisar(db, interest, skip)
  for (const userId of recipients) {
    pushNotification(db, userId, `Recomendado para ti: ${event.title}`, 'recomendacao', 'Recomendação', {
      type: 'event',
      id: event.id,
    })
  }
  return recipients.length
}

/** Garante que quem faz a ação é administrador. */
function exigirAdmin(db: AppData, userId: string): User {
  return requireRole(db, userId, ['admin'])
}

/** Resultado de criar ou editar: o evento, inscritos avisados e interessados avisados. */
export type ResultadoEventoAdmin = { event: AcademicEvent; alerted: number; notified: number }

/** Cria um evento (publicado ou rascunho). Se publicado, avisa os estudantes interessados. */
export async function criarEventoAdmin(
  adminId: string,
  form: EventoAdminForm,
  cover: EventCover | null,
  rascunho: boolean,
): Promise<ResultadoEventoAdmin> {
  const db = await loadDb()
  const admin = exigirAdmin(db, adminId)
  const errors = validarEventoAdmin(db, form)
  // Um rascunho exige menos campos do que um evento publicado.
  const required = rascunho ? CAMPOS_RASCUNHO_ADMIN : CAMPOS_EVENTO_ADMIN
  const first = required.map((field) => errors[field]).find(Boolean)
  // Mostra só o primeiro erro, sem o prefixo "Erro:" usado nos campos.
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))

  const interest = interesseDoEvento(form)
  const event: AcademicEvent = {
    ...camposDoFormulario(db, form, interest),
    id: uniqueId(form.title, db.events),
    createdBy: admin.id,
    status: rascunho ? 'rascunho' : 'publicado',
    // Valores iniciais de um evento novo: sem inscritos, gratuito e com certificado.
    registered: 0,
    capacityUnit: 'vagas',
    pendingValidation: 0,
    waitlist: 0,
    price: 'Gratuito',
    certificate: true,
    program: [],
    reminder24h: true,
  }
  if (cover) event.cover = cover
  // Remove campos opcionais vazios, para não guardar `undefined` no JSON.
  if (!event.endTime) delete event.endTime
  if (!event.registrationDeadline) delete event.registrationDeadline

  db.events.push(event)
  // Só avisa interessados quando publica e se o administrador o pediu.
  const notified = !rascunho && form.notify && interest ? avisarInteressados(db, event, interest, new Set()) : 0
  saveDb(db)
  return { event, alerted: 0, notified }
}

/** Ids dos utilizadores com inscrição ativa, para avisar de alterações. */
export function inscritosAAvisar(db: AppData, eventId: string): string[] {
  return [
    ...new Set(
      db.registrations.filter((item) => item.eventId === eventId && ACTIVE.includes(item.status)).map((item) => item.userId),
    ),
  ]
}

/** Guarda a edição de um evento pelo administrador e avisa os inscritos e, se pedido no formulário, os interessados. */
export async function editarEventoAdmin(
  adminId: string,
  eventId: string,
  form: EventoAdminForm,
  cover: EventCover | null,
): Promise<ResultadoEventoAdmin> {
  const db = await loadDb()
  exigirAdmin(db, adminId)
  const event = db.events.find((item) => item.id === eventId)
  if (!event) throw new Error(t('erro.eventoNaoEncontrado'))
  // Eventos que já terminaram ou foram cancelados ficam só de leitura.
  if (['cancelado', 'concluido'].includes(event.status)) throw new Error(t('erro.eventoNaoEditavel'))
  const errors = validarEventoAdmin(db, form, event)
  const required = event.status === 'rascunho' ? CAMPOS_RASCUNHO_ADMIN : CAMPOS_EVENTO_ADMIN
  const first = required.map((field) => errors[field]).find(Boolean)
  if (first) throw new Error(first.replace(/^(Erro|Error): /, ''))

  const interest = interesseDoEvento(form, event)
  Object.assign(event, camposDoFormulario(db, form, interest))
  if (cover) event.cover = cover
  else delete event.cover
  if (!event.endTime) delete event.endTime
  if (!event.registrationDeadline) delete event.registrationDeadline

  let alerted = 0
  let notified = 0
  // Num evento publicado, os inscritos são sempre avisados da alteração.
  if (event.status === 'publicado') {
    const recipients = inscritosAAvisar(db, event.id)
    const when = `${formatDate(event.date)} às ${formatTime(event.date)}`
    for (const recipient of recipients) {
      pushNotification(
        db,
        recipient,
        `Alteração ao evento ${event.title}: ${when} · ${event.location ?? 'local por definir'}`,
        'evento',
        'Alerta de evento',
        { type: 'event', id: event.id },
      )
    }
    alerted = recipients.length
    // Os interessados avisados excluem quem já está inscrito, para ninguém receber duas notificações.
    if (form.notify && interest) notified = avisarInteressados(db, event, interest, new Set(recipients))
  }

  saveDb(db)
  return { event, alerted, notified }
}
