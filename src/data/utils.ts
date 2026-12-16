import { t } from '../i18n/translate'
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

/** Data e hora atuais em `AAAA-MM-DDTHH:MM`, hora local, como as datas guardadas nos dados. */
export function now(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  // Sem `toISOString()`, que converteria para UTC; aqui fica a hora local, sem segundos.
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Texto em minúsculas, sem acentos e com hífenes, para usar em ids. */
export function slugify(text: string): string {
  // Remove acentos, passa a minúsculas e troca tudo o que não for letra ou número por hífenes.
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Id a partir de um texto, acrescentando `-2`, `-3`, … se já existir. */
export function uniqueId(base: string, taken: { id: string }[]): string {
  const ids = new Set(taken.map((item) => item.id))
  const root = slugify(base) || 'item'
  let candidate = root
  let n = 2
  // Se o id já existir, acrescenta -2, -3, … até encontrar um livre.
  while (ids.has(candidate)) {
    candidate = `${root}-${n}`
    n += 1
  }
  return candidate
}

/** Utilizador pelo id; erro se não existir. */
export function findUser(db: AppData, userId: string): User {
  const user = db.users.find((u) => u.id === userId)
  if (!user) throw new Error(t('erro.utilizadorNaoEncontrado'))
  return user
}

/** Garante que o utilizador tem um dos perfis indicados. É a verificação de permissões das ações. */
export function requireRole(db: AppData, userId: string, roles: Role[]): User {
  const user = findUser(db, userId)
  // É aqui que as ações recusam utilizadores sem o perfil necessário.
  if (!roles.includes(user.role)) throw new Error(t('erro.semPermissao'))
  return user
}

/** Texto obrigatório sem espaços à volta; erro com o nome do campo se estiver vazio. */
export function requireText(value: string | undefined, field: string): string {
  const text = value?.trim()
  if (!text) throw new Error(t('erro.campoObrigatorio', { field }))
  return text
}

/** Cria uma notificação (por ler) para um utilizador e devolve-a. Quem chama tem de gravar com `saveDb`. */
export function pushNotification(
  db: AppData,
  userId: string,
  title: string,
  category: NotificationCategory,
  categoryLabel: string,
  link: LinkTarget | null,
): AppNotification {
  // Id único a partir da hora atual (base 36) e da posição na lista.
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
  // Só altera o objeto em memória; quem chama grava com `saveDb`.
  db.notifications.push(notification)
  return notification
}

/** Rótulo de cada tipo de evento. */
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  workshop: 'Workshop',
  palestra: 'Palestra',
  jornada: 'Jornada científica',
  'feira-emprego': 'Feira de emprego',
  cultural: 'Cultural',
  desportiva: 'Desportiva',
}

/** Rótulo de cada tipo de oportunidade. */
export const OPPORTUNITY_TYPE_LABELS: Record<OpportunityType, string> = {
  estagio: 'Estágio',
  voluntariado: 'Voluntariado',
  bolsa: 'Bolsa',
  investigacao: 'Projeto de investigação',
  mobilidade: 'Mobilidade',
}

/** Rótulo de cada categoria de local. */
export const LOCATION_CATEGORY_LABELS: Record<LocationCategory, string> = {
  edificios: 'Edifícios',
  salas: 'Salas de aula',
  bibliotecas: 'Bibliotecas',
  cantinas: 'Cantinas',
  servicos: 'Serviços académicos',
  estudo: 'Espaços de estudo',
}

/** Rótulo de cada tipo de envio em massa. */
export const BROADCAST_TYPE_LABELS: Record<BroadcastType, string> = {
  evento: 'Alerta de evento',
  lembrete: 'Lembrete de inscrição',
  recomendacao: 'Recomendação',
  aviso: 'Aviso geral',
}
