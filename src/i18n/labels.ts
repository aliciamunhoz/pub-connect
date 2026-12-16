import type {
  AcademicEvent,
  AppNotification,
  Broadcast,
  Group,
  LocationCategory,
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

/** Públicos fixos de um envio, tal como ficam gravados. */
const BROADCAST_AUDIENCE_KEYS: Record<string, MessageKey> = {
  Todos: 'publicoEnvio.todos',
  'Todos os estudantes': 'publicoEnvio.estudantes',
  Estudantes: 'publicoEnvio.estudantesPapel',
  'Inscritos no evento': 'publicoEnvio.inscritos',
  Organizadores: 'publicoEnvio.organizadores',
  Administradores: 'publicoEnvio.administradores',
}

/**
 * Público de um envio no idioma atual. O texto gravado vem de `resolveAudience` ("Membros de X", "Interesse: X", …);
 * os formatos conhecidos são traduzidos e qualquer outro (ex.: "2.º e 3.º anos") aparece como foi gravado.
 */
export function broadcastAudienceLabel(audience: string): string {
  if (getCurrentLanguage() === 'pt') return audience
  const key = BROADCAST_AUDIENCE_KEYS[audience]
  if (key) return t(key)
  if (audience.startsWith('Membros de ')) return t('publicoEnvio.membrosDe', { name: audience.slice('Membros de '.length) })
  if (audience.startsWith('Interesse: ')) {
    return t('publicoEnvio.interesse', { interest: interestLabel(audience.slice('Interesse: '.length)) })
  }
  if (audience.startsWith('Estudantes de ')) return t('publicoEnvio.estudantesDe', { course: audience.slice('Estudantes de '.length) })
  return audience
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
  'Estudantes internacionais': 'publicoAlvo.internacionaisEvento',
  Docentes: 'publicoAlvo.docentes',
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

/*
 * Mapa do campus: os horários, pisos, entradas e legendas das plantas vêm guardados em português.
 * Em inglês, os formatos conhecidos são traduzidos na hora; nomes próprios (edifícios, ruas) ficam como estão.
 */

/** Abreviaturas dos dias da semana em inglês. */
const DAYS_EN: Record<string, string> = { Seg: 'Mon', Ter: 'Tue', Qua: 'Wed', Qui: 'Thu', Sex: 'Fri', Sáb: 'Sat', Dom: 'Sun' }

/** Tipo de local do mapa (Edifícios, Bibliotecas, …) no idioma atual. */
export function locationCategoryLabel(category: LocationCategory): string {
  return t(`categoriaLocal.${category}`)
}

/** Dia da semana abreviado ("Seg" → "Mon"); o valor guardado continua em português. */
export function dayLabel(day: string): string {
  return getCurrentLanguage() === 'pt' ? day : (DAYS_EN[day] ?? day)
}

/** Horário guardado (ex.: "Seg–Sex · 08:30 – 20:00", "Receção · 24 h") no idioma atual. */
export function hoursLabel(hours: string): string {
  if (getCurrentLanguage() === 'pt') return hours
  return (
    hours
      .replace('Todos os dias', 'Every day')
      .replace('Receção', 'Reception')
      // Só troca abreviaturas soltas (ex.: "Sex" em "Seg–Sex"), nunca dentro de outra palavra.
      .replace(/(?<!\p{L})(Seg|Ter|Qua|Qui|Sex|Sáb|Dom)(?!\p{L})/gu, (day) => DAYS_EN[day])
  )
}

/** Piso ("Piso 2", "1.º piso", "Piso 0") no idioma atual. */
export function floorLabel(floor: string): string {
  if (getCurrentLanguage() === 'pt') return floor
  if (floor === 'Piso 0') return t('piso.zero')
  // "Piso -1" ou "Piso 2" → "Floor -1" / "Floor 2".
  const numbered = /^Piso (-?\d+)$/.exec(floor)
  if (numbered) return t('piso.numero', { floor: numbered[1] })
  // "1.º piso" → "Floor 1".
  const ordinal = /^(\d+)\.º piso$/.exec(floor)
  if (ordinal) return t('piso.numero', { floor: ordinal[1] })
  return floor
}

/** Linha "edifício · piso · sala" de um local (ex.: "ESTiG · Piso 2 · Sala 203") no idioma atual. */
export function buildingLabel(building: string): string {
  if (getCurrentLanguage() === 'pt') return building
  return building
    .split(' · ')
    .map((part) => {
      const room = /^Sala (.+)$/.exec(part)
      if (room) return t('sala.numero', { number: room[1] })
      if (part === 'entrada principal') return t('entrada.principalCurta')
      if (part === 'Piso 0 e 1') return t('piso.zeroEUm')
      if (part === 'Anfiteatro') return t('tipoSala.anfiteatro')
      return floorLabel(part)
    })
    .join(' · ')
}

/** Equipamentos e acessibilidade guardados num local. */
const AMENITY_KEYS: Record<string, MessageKey> = {
  'Acesso a cadeira de rodas': 'equipamento.cadeiraRodas',
  Elevador: 'equipamento.elevador',
  'Wi-Fi eduroam': 'equipamento.wifi',
  Tomadas: 'equipamento.tomadas',
}

/** Equipamento de um local no idioma atual. */
export function amenityLabel(amenity: string): string {
  const key = AMENITY_KEYS[amenity]
  return key ? t(key) : amenity
}

/** Entrada mais próxima ("Porta norte do ESTiG", …) no idioma atual. */
export function entranceLabel(entrance: string): string {
  if (getCurrentLanguage() === 'pt') return entrance
  if (entrance === 'Entrada principal do campus') return t('entrada.campus')
  const door = /^(Porta norte|Porta sul|Entrada principal) do (.+)$/.exec(entrance)
  if (!door) return entrance
  const key: MessageKey =
    door[1] === 'Porta norte' ? 'entrada.norte' : door[1] === 'Porta sul' ? 'entrada.sul' : 'entrada.principal'
  return t(key, { name: door[2] })
}

/** Textos desenhados nas plantas e no mapa (Corredor, Escada 24, "P2 (saída)", paragem de autocarro). */
export function planTextLabel(text: string): string {
  if (getCurrentLanguage() === 'pt') return text
  const words: Record<string, string> = { Corredor: 'Corridor', Átrio: 'Lobby', Cobertura: 'Roof', Escada: 'Stairs' }
  return text
    .replace(/^(Corredor|Átrio|Cobertura|Escada)/, (word) => words[word])
    .replace('Entrada', 'Entrance')
    .replace('(saída)', '(exit)')
    .replace(/^Paragem/, 'Bus stop')
}

/** Linha de capacidade guardada (ex.: "30 lugares · acessível") no idioma atual. */
export function capacityLabel(line: string): string {
  if (getCurrentLanguage() === 'pt') return line
  return line
    .replace(/(\d+) lugares/, (_, count: string) => t('formLocal.lugares', { count }))
    .replace('acessível', t('formLocal.acessivel'))
}
