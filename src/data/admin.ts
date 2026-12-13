import type {
  AcademicEvent,
  AppData,
  Broadcast,
  BroadcastChannel,
  BroadcastType,
  CampusLocation,
  LinkTarget,
  LocationCategory,
  MapArea,
  MapPoint,
  Opportunity,
  OpportunityDetails,
  OpportunityType,
  RegistrationStatus,
  Role,
  User,
} from '../types'
import { loadDb, saveDb } from './store'
import {
  BROADCAST_TYPE_LABELS,
  LOCATION_CATEGORY_LABELS,
  OPPORTUNITY_TYPE_LABELS,
  now,
  pushNotification,
  requireRole,
  requireText,
  slugify,
  uniqueId,
} from './utils'

/** Aprova um evento pendente: publica-o na agenda e avisa quem o criou. Só para administradores. */
export async function aprovarEvento(userId: string, eventId: string): Promise<AcademicEvent> {
  const db = await loadDb()
  requireRole(db, userId, ['admin'])
  const event = db.events.find((e) => e.id === eventId)
  if (!event) throw new Error('Evento não encontrado.')
  if (event.status !== 'pendente') throw new Error('Este evento não está a aguardar aprovação.')

  event.status = 'publicado'
  if (event.createdBy) {
    pushNotification(db, event.createdBy, `Evento "${event.title}" aprovado e publicado`, 'aprovacoes', 'Aprovações', { type: 'event', id: event.id })
  }

  saveDb(db)
  return event
}

/** Dados do formulário de nova oportunidade. `notificarInteresse` avisa os estudantes com esse interesse. */
export type NovaOportunidade = {
  title: string
  type: OpportunityType
  entity: string
  deadline: string
  summary?: string
  details?: OpportunityDetails
  requirements?: string[]
  howToApply?: string[]
  tags?: string[]
  applyUrl?: string
  audience?: string[]
  notificarInteresse?: string | null
  rascunho?: boolean
}

/** Resultado de publicar: a oportunidade criada e quantos estudantes foram avisados. */
export type OportunidadePublicada = { opportunity: Opportunity; notified: number }

/** Cria uma oportunidade (ou rascunho) e, se publicada, avisa os estudantes ativos com o interesse escolhido. */
export async function publicarOportunidade(userId: string, input: NovaOportunidade): Promise<OportunidadePublicada> {
  const db = await loadDb()
  requireRole(db, userId, ['admin'])
  const title = requireText(input.title, 'Título')
  const entity = requireText(input.entity, 'Entidade')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deadline)) throw new Error('O prazo tem de estar no formato AAAA-MM-DD.')
  if (!input.rascunho && input.deadline < now().slice(0, 10)) throw new Error('O prazo não pode ser anterior a hoje.')
  const applyUrl = input.applyUrl?.trim() || undefined
  if (applyUrl && !/^https?:\/\/\S+\.\S+$/.test(applyUrl)) throw new Error('O link de candidatura tem de começar por http:// ou https://.')

  const opportunity: Opportunity = {
    id: uniqueId(slugify(title).startsWith(input.type) ? title : `${input.type}-${title}`, db.opportunities),
    title,
    type: input.type,
    typeLabel: OPPORTUNITY_TYPE_LABELS[input.type],
    entity,
    deadline: input.deadline,
    status: input.rascunho ? 'rascunho' : 'ativa',
    interested: 0,
    tags: input.tags ?? [],
    summary: input.summary?.trim() ?? '',
    details: input.details ?? {},
    requirements: input.requirements ?? [],
    howToApply: input.howToApply ?? (applyUrl ? [`Submete a candidatura em ${applyUrl}`] : []),
    savedBy: [],
    applyUrl,
    audience: input.audience ?? [],
    createdAt: now(),
  }

  db.opportunities.push(opportunity)

  let notified = 0
  const interest = input.notificarInteresse
  if (!input.rascunho && interest) {
    for (const user of db.users) {
      if (user.role !== 'estudante' || user.status !== 'ativo' || !(user.interests ?? []).includes(interest)) continue
      pushNotification(db, user.id, `Nova oportunidade: ${title} · ${entity}`, 'oportunidade', 'Oportunidade', {
        type: 'opportunity',
        id: opportunity.id,
      })
      notified += 1
    }
  }

  saveDb(db)
  return { opportunity, notified }
}

/**
 * Público de uma notificação em massa: todos, só estudantes, um curso, um perfil, inscritos de um evento, membros de um grupo ou interessados num tema.
 */
export type Audiencia =
  | { kind: 'todos' }
  | { kind: 'estudantes' }
  | { kind: 'inscritos'; eventId: string; statuses?: RegistrationStatus[] }
  | { kind: 'membros'; groupId: string }
  | { kind: 'interesse'; interest: string; eventId?: string }
  | { kind: 'curso'; course: string }
  | { kind: 'papel'; role: Role }

/** Dados de uma notificação em massa. Sem `sendAt`, é enviada de imediato. */
export type NovaNotificacao = {
  title: string
  message?: string
  type: BroadcastType
  audience: Audiencia
  channel: BroadcastChannel
  sendAt?: string
  link?: LinkTarget | null
}

/** Rótulos no plural, usados para descrever o público nas notificações. */
const ROLE_PLURAL: Record<Role, string> = {
  estudante: 'Estudantes',
  organizador: 'Organizadores',
  admin: 'Administradores',
}

/** Estados que contam como inscrição ativa num evento. */
const INSCRICAO_ATIVA: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

/** Estudantes ativos com um interesse que ainda não estão inscritos no evento. Usado para divulgar eventos. */
export function interessadosPorConvidar(db: AppData, event: AcademicEvent, interest: string): User[] {
  const registered = new Set(
    db.registrations
      .filter((r) => r.eventId === event.id && INSCRICAO_ATIVA.includes(r.status))
      .map((r) => r.userId),
  )
  return db.users.filter(
    (u) => u.role === 'estudante' && u.status === 'ativo' && u.interests?.includes(interest) && !registered.has(u.id),
  )
}

/**
 * Converte um público na lista de destinatários e num rótulo legível.
 * Organizadores só podem notificar inscritos e interessados dos seus eventos e membros dos seus grupos; o administrador pode notificar qualquer público.
 */
export function resolveAudience(db: AppData, sender: User, audience: Audiencia): { users: User[]; label: string } {
  // Um organizador só pode notificar quem está ligado aos seus eventos ou grupos.
  if (sender.role === 'organizador') {
    const denied = 'Só podes enviar notificações aos inscritos dos teus eventos e aos membros dos teus grupos.'
    if (audience.kind === 'inscritos') {
      const event = db.events.find((e) => e.id === audience.eventId)
      if (!event || event.createdBy !== sender.id) throw new Error(denied)
    } else if (audience.kind === 'membros') {
      const group = db.groups.find((g) => g.id === audience.groupId)
      if (!group || group.managerId !== sender.id) throw new Error(denied)
    // Divulgação: o interesse tem de ser um dos interesses do próprio evento.
    } else if (audience.kind === 'interesse' && audience.eventId) {
      const event = db.events.find((e) => e.id === audience.eventId)
      if (!event || event.createdBy !== sender.id || !event.interests?.includes(audience.interest)) throw new Error(denied)
    } else {
      throw new Error(denied)
    }
  }

  // Converte o público na lista de destinatários (só contas ativas).
  switch (audience.kind) {
    case 'todos':
      return { users: db.users.filter((u) => u.status === 'ativo'), label: 'Todos' }
    case 'estudantes':
      return { users: db.users.filter((u) => u.role === 'estudante' && u.status === 'ativo'), label: 'Todos os estudantes' }
    case 'inscritos': {
      if (!db.events.some((e) => e.id === audience.eventId)) throw new Error('Evento não encontrado.')
      // Por defeito, notifica os confirmados e os pendentes.
      const statuses: RegistrationStatus[] = audience.statuses ?? ['confirmada', 'pendente']
      const ids = new Set(
        db.registrations
          .filter((r) => r.eventId === audience.eventId && statuses.includes(r.status))
          .map((r) => r.userId),
      )
      return { users: db.users.filter((u) => ids.has(u.id)), label: 'Inscritos no evento' }
    }
    case 'membros': {
      const group = db.groups.find((g) => g.id === audience.groupId)
      if (!group) throw new Error('Grupo não encontrado.')
      const ids = new Set(group.memberIds)
      return { users: db.users.filter((u) => u.status === 'ativo' && ids.has(u.id)), label: `Membros de ${group.name}` }
    }
    case 'interesse': {
      if (audience.eventId) {
        const event = db.events.find((e) => e.id === audience.eventId)
        if (!event) throw new Error('Evento não encontrado.')
        // Divulgação de um evento: só os interessados que ainda não se inscreveram.
        return { users: interessadosPorConvidar(db, event, audience.interest), label: `Interesse: ${audience.interest}` }
      }
      return {
        users: db.users.filter((u) => u.status === 'ativo' && u.interests?.includes(audience.interest)),
        label: `Interesse: ${audience.interest}`,
      }
    }
    case 'curso':
      return {
        users: db.users.filter((u) => u.status === 'ativo' && u.role === 'estudante' && u.course === audience.course),
        label: `Estudantes de ${audience.course}`,
      }
    case 'papel':
      return {
        users: db.users.filter((u) => u.status === 'ativo' && u.role === audience.role),
        label: ROLE_PLURAL[audience.role],
      }
  }
}

/**
 * Cria um envio em massa e entrega uma notificação a cada destinatário. Se `sendAt` for no futuro, fica agendado.
 */
export async function enviarNotificacao(userId: string, input: NovaNotificacao): Promise<Broadcast> {
  const db = await loadDb()
  const sender = requireRole(db, userId, ['admin', 'organizador'])
  const title = requireText(input.title, 'Título')
  if (title.length > 60) throw new Error('O título não pode ter mais de 60 caracteres.')
  const message = input.message?.trim() || undefined
  const { users, label } = resolveAudience(db, sender, input.audience)
  if (users.length === 0) throw new Error('Não há destinatários para esta notificação.')

  const sendAt = input.sendAt ?? now()
  // Com data futura fica agendado; as notificações só são criadas quando for enviado.
  const scheduled = sendAt > now()
  const typeLabel = BROADCAST_TYPE_LABELS[input.type]

  const broadcast: Broadcast = {
    id: `b-${Date.now().toString(36)}`,
    title,
    type: input.type,
    typeLabel,
    audience: label,
    recipients: users.length,
    channel: input.channel,
    channelLabel: input.channel === 'app-email' ? 'App + email' : 'App',
    sendAt,
    status: scheduled ? 'agendada' : 'enviada',
    link: input.link ?? null,
    message,
    sentBy: sender.id,
  }

  db.broadcasts.push(broadcast)
  // Envio imediato: cria uma notificação para cada destinatário.
  if (!scheduled) {
    for (const user of users) {
      const notification = pushNotification(db, user.id, title, input.type, typeLabel, broadcast.link)
      if (message) notification.message = message
    }
  }

  saveDb(db)
  return broadcast
}

/** Dados do formulário de local do mapa. `x` e `y` são a posição do ponto em percentagem. */
export type NovoLocal = {
  name: string
  category: LocationCategory
  x: number
  y: number
  building?: string
  hours?: string
  info?: string[]
  area?: MapArea
  parentId?: string | null
  code?: string
  floor?: string
  description?: string
  capacity?: number | null
  days?: string[]
  opens?: string
  closes?: string
  amenities?: string[]
  entrance?: string
  contact?: string
  photo?: string
  visible?: boolean
  eventVenue?: boolean
  studySuggestion?: boolean
  rascunho?: boolean
}

/** Coordenadas do mapa têm de estar entre 0 e 100 (percentagem). */
function inRange(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 100
}

/** Procura outro local com o mesmo código (ex.: B1.02), para impedir códigos repetidos. */
export function localComCodigo(db: AppData, code: string, ignoreId?: string): CampusLocation | undefined {
  const normalized = code.trim().toLowerCase()
  if (!normalized) return undefined
  return db.locations.find((item) => item.id !== ignoreId && item.code?.toLowerCase() === normalized)
}

/** Adiciona um local ao mapa do campus. Só para administradores; valida nome e código únicos. */
export async function adicionarLocal(userId: string, input: NovoLocal): Promise<CampusLocation> {
  const db = await loadDb()
  requireRole(db, userId, ['admin'])
  const name = requireText(input.name, 'Nome')
  if (!inRange(input.x) || !inRange(input.y)) throw new Error('As coordenadas x e y têm de estar entre 0 e 100.')
  if (db.locations.some((l) => l.name.toLowerCase() === name.toLowerCase())) throw new Error('Já existe um local com este nome.')
  const code = input.code?.trim() || undefined
  if (code) {
    const existing = localComCodigo(db, code)
    if (existing) throw new Error(`Já existe um local com este código (${existing.name}).`)
  }
  const parent = input.parentId ? db.locations.find((item) => item.id === input.parentId) : undefined
  if (input.parentId && !parent) throw new Error('Edifício não encontrado.')

  const size = parent ? 4 : 14
  const area: MapArea = input.area ?? {
    x: Math.min(Math.max(input.x - size / 2, 0), 100 - size),
    y: Math.min(Math.max(input.y - size / 2, 0), 100 - size),
    width: size,
    height: size,
  }

  const location: CampusLocation = {
    id: uniqueId(name, db.locations),
    name,
    category: input.category,
    categoryLabel: LOCATION_CATEGORY_LABELS[input.category],
    building: input.building?.trim() || null,
    hours: input.hours?.trim() || null,
    info: input.info?.length ? input.info : null,
    x: input.x,
    y: input.y,
    area,
    parentId: parent?.id ?? null,
    code,
    floor: input.floor,
    description: input.description?.trim() || undefined,
    capacity: input.capacity ?? null,
    days: input.days,
    opens: input.opens,
    closes: input.closes,
    amenities: input.amenities,
    entrance: input.entrance,
    contact: input.contact?.trim() || undefined,
    photo: input.photo,
    visible: input.visible ?? true,
    eventVenue: input.eventVenue ?? false,
    studySuggestion: input.studySuggestion ?? false,
    status: input.rascunho ? 'rascunho' : 'publicado',
    createdAt: now(),
  }

  db.locations.push(location)
  saveDb(db)
  return location
}

/** Edita um local. Se o ponto mudar de sítio, o retângulo e as partes do edifício (`shape`) deslocam-se com ele. */
export async function editarLocal(userId: string, locationId: string, input: NovoLocal): Promise<CampusLocation> {
  const db = await loadDb()
  requireRole(db, userId, ['admin'])
  const location = db.locations.find((item) => item.id === locationId)
  if (!location) throw new Error('Local não encontrado.')
  const name = requireText(input.name, 'Nome')
  if (!inRange(input.x) || !inRange(input.y)) throw new Error('As coordenadas x e y têm de estar entre 0 e 100.')
  if (db.locations.some((l) => l.id !== locationId && l.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Já existe um local com este nome.')
  }
  const code = input.code?.trim() || undefined
  if (code) {
    const existing = localComCodigo(db, code, locationId)
    if (existing) throw new Error(`Já existe um local com este código (${existing.name}).`)
  }
  const parent = input.parentId ? db.locations.find((item) => item.id === input.parentId) : undefined
  if (input.parentId && !parent) throw new Error('Edifício não encontrado.')
  if (parent?.id === locationId) throw new Error('Um local não pode estar dentro de si próprio.')

  // Quanto o ponto se moveu: o desenho do edifício acompanha o ponto.
  const dx = input.x - location.x
  const dy = input.y - location.y
  // Mantém cada retângulo dentro dos limites do mapa (0–100%).
  const clamp = (value: number, size: number) => Math.min(Math.max(value, 0), 100 - size)
  const shift = (area: MapArea): MapArea => ({
    ...area,
    x: clamp(area.x + dx, area.width),
    y: clamp(area.y + dy, area.height),
  })
  location.area = shift(location.area)
  if (location.shape) location.shape = location.shape.map(shift)
  // O contorno real e a etiqueta também acompanham o ponto.
  const move = (point: MapPoint): MapPoint => ({ x: point.x + dx, y: point.y + dy })
  if (location.outline) location.outline = location.outline.map((polygon) => polygon.map(move))
  if (location.labelAt) location.labelAt = move(location.labelAt)
  Object.assign(location, {
    name,
    category: input.category,
    categoryLabel: LOCATION_CATEGORY_LABELS[input.category],
    // Campos de texto vazios mantêm o valor anterior, em vez de apagar a informação.
    building: input.building?.trim() || (parent ? null : location.building),
    hours: input.hours?.trim() || location.hours,
    info: input.info?.length ? input.info : location.info,
    x: input.x,
    y: input.y,
    parentId: parent?.id ?? null,
    code,
    floor: input.floor,
    description: input.description?.trim() || undefined,
    capacity: input.capacity ?? null,
    days: input.days,
    opens: input.opens,
    closes: input.closes,
    amenities: input.amenities,
    entrance: input.entrance,
    contact: input.contact?.trim() || undefined,
    photo: input.photo,
    visible: input.visible ?? true,
    eventVenue: input.eventVenue ?? false,
    studySuggestion: input.studySuggestion ?? false,
    status: input.rascunho ? 'rascunho' : 'publicado',
  } satisfies Partial<CampusLocation>)

  saveDb(db)
  return location
}
