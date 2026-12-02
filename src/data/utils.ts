import type {
  AppData,
  AppNotification,
  BroadcastType,
  EventType,
  LinkTarget,
  LocationCategory,
  NotificationCategory,
  OpportunityType,
  Role,
  User,
} from '../types'

export function now(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function uniqueId(base: string, taken: { id: string }[]): string {
  const ids = new Set(taken.map((item) => item.id))
  const root = slugify(base) || 'item'
  let candidate = root
  let n = 2
  while (ids.has(candidate)) {
    candidate = `${root}-${n}`
    n += 1
  }
  return candidate
}

export function findUser(db: AppData, userId: string): User {
  const user = db.users.find((u) => u.id === userId)
  if (!user) throw new Error('Utilizador não encontrado.')
  return user
}

export function requireRole(db: AppData, userId: string, roles: Role[]): User {
  const user = findUser(db, userId)
  if (!roles.includes(user.role)) throw new Error('Não tens permissão para esta ação.')
  return user
}

export function requireText(value: string | undefined, field: string): string {
  const text = value?.trim()
  if (!text) throw new Error(`O campo "${field}" é obrigatório.`)
  return text
}

export function pushNotification(
  db: AppData,
  userId: string,
  title: string,
  category: NotificationCategory,
  categoryLabel: string,
  link: LinkTarget | null,
): AppNotification {
  const notification: AppNotification = {
    id: `n-${Date.now().toString(36)}-${db.notifications.length + 1}`,
    userId,
    title,
    category,
    categoryLabel,
    createdAt: now(),
    read: false,
    link,
  }
  db.notifications.push(notification)
  return notification
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  workshop: 'Workshop',
  palestra: 'Palestra',
  jornada: 'Jornada científica',
  'feira-emprego': 'Feira de emprego',
  cultural: 'Cultural',
  desportiva: 'Desportiva',
}

export const OPPORTUNITY_TYPE_LABELS: Record<OpportunityType, string> = {
  estagio: 'Estágio',
  voluntariado: 'Voluntariado',
  bolsa: 'Bolsa',
  investigacao: 'Projeto de investigação',
  mobilidade: 'Mobilidade',
}

export const LOCATION_CATEGORY_LABELS: Record<LocationCategory, string> = {
  edificios: 'Edifícios',
  salas: 'Salas de aula',
  bibliotecas: 'Bibliotecas',
  cantinas: 'Cantinas',
  servicos: 'Serviços académicos',
  estudo: 'Espaços de estudo',
}

export const BROADCAST_TYPE_LABELS: Record<BroadcastType, string> = {
  evento: 'Alerta de evento',
  lembrete: 'Lembrete de inscrição',
  recomendacao: 'Recomendação',
  aviso: 'Aviso geral',
}
