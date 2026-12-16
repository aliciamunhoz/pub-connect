import type {
  AcademicEvent,
  AppNotification,
  Broadcast,
  Group,
  Opportunity,
} from '../types'
import { getCurrentLanguage, t } from './translate'
import type { MessageKey } from './translate'

/**
 * Rótulos que vêm guardados nos dados (ex.: `event.typeLabel`), mostrados no idioma atual.
 * Em português usa-se o rótulo guardado, que pode ser mais específico (ex.: "Associação académica").
 * Em inglês traduz-se pelo código do tipo, que é sempre um dos valores conhecidos.
 */

/** Tipo de evento (Workshop, Palestra, …). */
export function eventTypeLabel(event: Pick<AcademicEvent, 'type' | 'typeLabel'>): string {
  return getCurrentLanguage() === 'pt' ? event.typeLabel : t(`tipoEvento.${event.type}`)
}

/** Tipo de grupo (Núcleo, Associação, …). */
export function groupTypeLabel(group: Pick<Group, 'type' | 'typeLabel'>): string {
  return getCurrentLanguage() === 'pt' ? group.typeLabel : t(`tipoGrupo.${group.type}`)
}

/** Regra de adesão do grupo (livre ou com aprovação). */
export function groupAccessLabel(group: Pick<Group, 'access' | 'accessLabel'>): string {
  return getCurrentLanguage() === 'pt' ? group.accessLabel : t(`acessoGrupo.${group.access}`)
}

/** Tipo de oportunidade (Estágio, Bolsa, …). */
export function opportunityTypeLabel(opportunity: Pick<Opportunity, 'type' | 'typeLabel'>): string {
  return getCurrentLanguage() === 'pt' ? opportunity.typeLabel : t(`tipoOportunidade.${opportunity.type}`)
}

/** Categoria de uma notificação recebida (Lembrete, Aprovações, …). */
export function notificationCategoryLabel(notification: Pick<AppNotification, 'category' | 'categoryLabel'>): string {
  return getCurrentLanguage() === 'pt'
    ? notification.categoryLabel
    : t(`categoriaNotificacao.${notification.category}`)
}

/** Tipo de uma notificação enviada pelo admin ou organizador. */
export function broadcastTypeLabel(broadcast: Pick<Broadcast, 'type' | 'typeLabel'>): string {
  return getCurrentLanguage() === 'pt' ? broadcast.typeLabel : t(`tipoEnvio.${broadcast.type}`)
}

/** Canal de envio de uma notificação (App ou App + email). */
export function broadcastChannelLabel(broadcast: Pick<Broadcast, 'channel' | 'channelLabel'>): string {
  return getCurrentLanguage() === 'pt' ? broadcast.channelLabel : t(`canalEnvio.${broadcast.channel}`)
}

/**
 * Interesses em inglês. Os interesses são texto livre guardado em português; os conhecidos são traduzidos
 * e um interesse novo, criado por um utilizador, aparece tal como foi escrito.
 */
const INTERESTS_EN: Record<string, string> = {
  Carreira: 'Career',
  Comunicação: 'Communication',
  Cultura: 'Culture',
  Design: 'Design',
  Desporto: 'Sport',
  Empreendedorismo: 'Entrepreneurship',
  Engenharia: 'Engineering',
  Ensino: 'Teaching',
  'Ensino superior': 'Higher education',
  Eventos: 'Events',
  Fotografia: 'Photography',
  Gestão: 'Management',
  Internacional: 'International',
  Investigação: 'Research',
  Línguas: 'Languages',
  Mobilidade: 'Mobility',
  Música: 'Music',
  Programação: 'Programming',
  Saúde: 'Health',
  Tecnologia: 'Technology',
  Voluntariado: 'Volunteering',
  Workshops: 'Workshops',
}

/** Preço de um evento: o valor por defeito "Gratuito" é traduzido; outros preços ficam como foram escritos. */
export function priceLabel(price: string | undefined): string | undefined {
  return price === 'Gratuito' ? t('preco.gratuito') : price
}

/** Opções fixas do público-alvo de uma oportunidade; os cursos ficam como estão (são conteúdo). */
const AUDIENCE_KEYS: Record<string, MessageKey> = {
  'Todos os cursos': 'publicoAlvo.todos',
  '2.º ano ou superior': 'publicoAlvo.segundoAno',
  Internacionais: 'publicoAlvo.internacionais',
}

/** Público-alvo no idioma atual (o valor guardado continua em português). */
export function audienceLabel(audience: string): string {
  const key = AUDIENCE_KEYS[audience]
  return key ? t(key) : audience
}

/** Interesse no idioma atual (o valor guardado continua em português). */
export function interestLabel(interest: string): string {
  return getCurrentLanguage() === 'pt' ? interest : (INTERESTS_EN[interest] ?? interest)
}
