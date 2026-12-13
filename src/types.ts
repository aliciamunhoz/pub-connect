/** Perfis da plataforma. Cada um tem o seu menu e as suas rotas. */
export type Role = 'estudante' | 'organizador' | 'admin'

/** Estado da conta. `pedido-pendente` é uma conta que aguarda aprovação da administração. */
export type UserStatus = 'ativo' | 'inativo' | 'pedido-pendente'

/** Idioma da interface preferido pelo utilizador. */
export type Language = 'pt' | 'en'

/** Que tipos de notificação o utilizador quer receber e por que canais. */
export type NotificationPrefs = {
  eventos: boolean
  lembretes: boolean
  recomendacoes: boolean
  inscricoes?: boolean
  aprovacoes?: boolean
  validacao?: boolean
  capacidade?: boolean
  email?: boolean
  app?: boolean
}

/** Opções de privacidade do perfil público do staff. */
export type ProfilePrivacy = {
  visible: boolean
  showContact: boolean
  suggestions: boolean
}

/** Permissões que o administrador pode atribuir a organizadores e administradores. */
export type Permission =
  | 'criar-eventos'
  | 'validar-inscricoes'
  | 'cancelar-eventos'
  | 'criar-grupos'
  | 'moderar-grupos'
  | 'notificar-membros'
  | 'publicar-oportunidades'

/** Entrada do histórico de alterações de uma conta (quem fez o quê e quando). */
export type UserHistoryEntry = {
  id: string
  title: string
  by: string
  at: string
}

/** Campos comuns a todos os utilizadores. */
type BaseUser = {
  id: string
  roleLabel: string
  name: string
  // Iniciais mostradas no avatar quando não há fotografia.
  initials: string
  email: string
  status: UserStatus
  language?: Language
  interests?: string[]
  notificationPrefs?: NotificationPrefs
  avatar?: string
  privacy?: ProfilePrivacy
  permissions?: Permission[]
  // Grupo a que as permissões do staff se limitam; `null` = toda a plataforma.
  scopeGroupId?: string | null
  // Data (`AAAA-MM-DD`) até à qual a conta é válida; `null` = sem data de fim.
  validUntil?: string | null
  createdAt?: string
  history?: UserHistoryEntry[]
}

/** Estudante: curso, ano e se é internacional. */
export type StudentUser = BaseUser & {
  role: 'estudante'
  course: string
  year: number
  international: boolean
}

/** Organizador ou administrador: entidade, cargo e dados de contacto públicos. */
export type StaffUser = BaseUser & {
  role: 'organizador' | 'admin'
  entity: string
  position: string
  bio: string
  contact: string
  linkedin: string
}

/** Qualquer utilizador. O campo `role` distingue estudante de staff. */
export type User = StudentUser | StaffUser

/** Tipos de evento da agenda académica. */
export type EventType = 'workshop' | 'palestra' | 'jornada' | 'feira-emprego' | 'cultural' | 'desportiva'

/** Ciclo de vida de um evento: rascunho → pendente (aprovação) → publicado → concluído ou cancelado. */
export type EventStatus = 'rascunho' | 'pendente' | 'publicado' | 'cancelado' | 'concluido'

/** Se a capacidade conta pessoas (vagas) ou equipas. */
export type CapacityUnit = 'vagas' | 'equipas'

/** Linha do programa de um evento. */
export type ProgramItem = {
  time: string
  title: string
}

/**
 * Evento da agenda académica. `registered`, `waitlist` e `pendingValidation` são contadores mantidos pelas ações de inscrição.
 */
export type AcademicEvent = {
  id: string
  title: string
  type: EventType
  // Rótulos guardados junto do valor, para não ter de os calcular em cada ecrã.
  typeLabel: string
  interests?: string[]
  // Data e hora de início em hora local: `AAAA-MM-DDTHH:MM`.
  date: string
  // Nome do local em texto; `locationId` liga ao local do mapa.
  location: string | null
  locationId: string | null
  organizer: string
  // Id de quem criou o evento; eventos do seed podem não ter.
  createdBy: string | null
  status: EventStatus
  // `null` significa entrada livre, sem limite de vagas.
  capacity: number | null
  // Contadores atualizados pelas ações de inscrição, para não contar inscrições a cada ecrã.
  registered: number | null
  capacityUnit: CapacityUnit
  pendingValidation: number
  waitlist: number
  price: string
  certificate: boolean
  description: string
  program: ProgramItem[]
  // Hora de fim (`HH:MM`), no mesmo dia de `date`.
  endTime?: string
  cover?: EventCover
  // Se o organizador valida as inscrições à mão; em falta conta como sim.
  requiresValidation?: boolean
  reminder24h?: boolean
  submittedAt?: string
  registrationDeadline?: string
  audience?: string[]
}

/** Imagem de capa de um evento, guardada como data URL. */
export type EventCover = {
  src: string
  alt: string
  fileName: string
  width: number
  height: number
  sizeBytes: number
}

/** Estado de uma inscrição num evento. */
export type RegistrationStatus = 'pendente' | 'confirmada' | 'lista-espera' | 'recusada' | 'cancelada'

/** Presença registada pelo organizador no dia do evento. */
export type Attendance = 'presente' | 'ausente'

/** Certificado de participação emitido para uma inscrição. */
export type Certificate = {
  code: string
  status: 'valido' | 'revogado'
  durationHours?: number
}

/** Inscrição de um utilizador num evento. */
export type Registration = {
  id: string
  eventId: string
  userId: string
  status: RegistrationStatus
  registeredAt: string
  // `null` enquanto a presença não for registada no dia do evento.
  attendance: Attendance | null
  checkInAt?: string
  // Quando o estudante confirmou que vai (diferente do check-in no dia).
  presenceConfirmedAt?: string
  certificate?: Certificate
}

/** Tipos de grupo: estudo, núcleo, associação ou clube. */
export type GroupType = 'grupo-estudo' | 'nucleo' | 'associacao' | 'clube'

/** `livre`: qualquer estudante entra; `pedido`: o responsável aprova os pedidos de adesão. */
export type GroupAccess = 'livre' | 'pedido'

/** Ciclo de vida de um grupo: rascunho → pendente (aprovação) → ativo → arquivado. */
export type GroupStatus = 'rascunho' | 'pendente' | 'ativo' | 'arquivado'

/** Pedido de adesão a um grupo com acesso por pedido. */
export type JoinRequest = {
  userId: string
  requestedAt: string
  status: 'pendente' | 'aceite' | 'recusado'
}

/** Sessão (encontro) agendada por um grupo. */
export type GroupSession = {
  id: string
  title: string
  date: string
  location: string
  capacity: number | null
  registered: number | null
  attendeeIds?: string[]
}

/** Frequência dos encontros regulares de um grupo. */
export type GroupFrequency = 'semanal' | 'quinzenal' | 'mensal'

/** Se o grupo aparece na listagem pública ou só por convite. */
export type GroupVisibility = 'publico' | 'convite'

/** Encontro regular de um grupo: dia, hora e local (físico ou online). */
export type GroupMeeting = {
  frequency: GroupFrequency
  weekday: number
  time: string
  locationId: string | null
  location: string
  online: boolean
  onlineUrl?: string
}

/** Grupo de estudo, núcleo, associação ou clube. */
export type Group = {
  id: string
  name: string
  initials: string
  type: GroupType
  typeLabel: string
  interests?: string[]
  description: string
  about?: string
  tags?: string[]
  // Mantido junto com `memberIds`, para mostrar o número sem contar a lista.
  membersCount: number
  access: GroupAccess
  accessLabel: string
  // Responsável pelo grupo; pode ficar vazio enquanto o pedido de criação está pendente.
  managerId: string | null
  memberIds: string[]
  joinRequests: JoinRequest[]
  sessions: GroupSession[]
  eventIds: string[]
  status: GroupStatus
  // Quem pediu a criação do grupo (também é usado nos pedidos de permissão).
  requestedBy?: string
  topic?: string
  course?: string
  year?: number
  meeting?: GroupMeeting
  memberLimit?: number | null
  visibility?: GroupVisibility
  invitedIds?: string[]
  submittedAt?: string
  logo?: string
  contactEmail?: string
  // Local do mapa usado como sede do grupo.
  headquartersId?: string | null
}

/** Tipos de oportunidade publicados no Centro de Oportunidades. */
export type OpportunityType = 'estagio' | 'voluntariado' | 'bolsa' | 'investigacao' | 'mobilidade'

/** Estado de uma oportunidade. */
export type OpportunityStatus = 'rascunho' | 'ativa' | 'arquivada'

/** Detalhes opcionais mostrados no cartão de uma oportunidade. */
export type OpportunityDetails = {
  kind?: string
  duration?: string
  location?: string
  start?: string
}

/** Oportunidade (estágio, bolsa, voluntariado, …). `savedBy` e `appliedBy` guardam os ids dos estudantes. */
export type Opportunity = {
  id: string
  title: string
  type: OpportunityType
  typeLabel: string
  entity: string
  deadline: string
  status: OpportunityStatus
  interested: number
  tags: string[]
  summary: string
  details: OpportunityDetails
  requirements: string[]
  howToApply: string[]
  savedBy: string[]
  appliedBy?: string[]
  applyUrl?: string
  audience?: string[]
  createdAt?: string
}

/** Categorias de locais do mapa do campus. */
export type LocationCategory = 'edificios' | 'salas' | 'bibliotecas' | 'cantinas' | 'servicos' | 'estudo'

/** Ponto no mapa, em percentagem da largura (x) e da altura (y). */
export type MapPoint = {
  x: number
  y: number
}

/** Retângulo no mapa, em percentagem. */
export type MapArea = MapPoint & {
  width: number
  height: number
}

/**
 * Local do campus. Os edifícios reais têm o contorno em `outline` (um ou mais polígonos); os criados no
 * admin usam `area` (retângulo principal) e `shape` (outras partes). `area` é sempre o retângulo que envolve
 * o edifício. Um local com `parentId` é uma sala dentro de um edifício.
 */
export type CampusLocation = MapPoint & {
  id: string
  name: string
  category: LocationCategory
  categoryLabel: string
  building: string | null
  hours: string | null
  info: string[] | null
  // Retângulos em percentagem do mapa; `shape` acrescenta as outras partes do edifício.
  area: MapArea
  shape?: MapArea[]
  // Contorno real do edifício: um polígono por bloco, em percentagem do mapa. Vazio quando o fundo já o desenha.
  outline?: MapPoint[][]
  // Nome curto mostrado na etiqueta do mapa (ex.: "ESTiG").
  shortName?: string
  // Posição da etiqueta, ligada ao edifício por uma linha; sem ela, o nome fica por baixo do marcador.
  labelAt?: MapPoint
  // Edifício com planta detalhada dos pisos (ex.: "estig").
  planId?: string
  // Sala ligada a uma divisão da planta (id de `PLANTAS_ESTIG`).
  planRoom?: string
  // Preenchido nas salas: id do edifício onde estão.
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
  // Pode ser escolhido como local de eventos.
  eventVenue?: boolean
  studySuggestion?: boolean
  status?: 'publicado' | 'rascunho'
  createdAt?: string
}

/** Dimensões do desenho do mapa, em pixéis. */
export type CampusMap = {
  width: number
  height: number
}

/** Destino de uma notificação. */
export type LinkTarget = {
  type: 'event' | 'group' | 'opportunity' | 'location'
  id: string
}

/** Categorias de notificação, usadas para filtrar e para o rótulo mostrado. */
export type NotificationCategory =
  | 'evento'
  | 'lembrete'
  | 'recomendacao'
  | 'oportunidade'
  | 'aviso'
  | 'inscricoes'
  | 'aprovacoes'
  | 'alerta'
  | 'sugestao'

/** Notificação recebida por um utilizador. */
export type AppNotification = {
  id: string
  userId: string
  title: string
  category: NotificationCategory
  categoryLabel: string
  createdAt: string
  read: boolean
  // Para onde a notificação leva ao ser aberta; o caminho depende do perfil de quem a recebe.
  link: LinkTarget | null
  message?: string
}

/** Tipos de envio em massa. */
export type BroadcastType = 'evento' | 'lembrete' | 'recomendacao' | 'aviso'

/** Canal do envio: só na app ou também por email. */
export type BroadcastChannel = 'app' | 'app-email'

/** Estado de um envio em massa. */
export type BroadcastStatus = 'agendada' | 'enviada' | 'automatica'

/** Notificação enviada (ou agendada) para um público. Gera uma `AppNotification` por destinatário. */
export type Broadcast = {
  id: string
  title: string
  type: BroadcastType
  typeLabel: string
  // Descrição do público e número de destinatários no momento do envio.
  audience: string
  recipients: number
  channel: BroadcastChannel
  channelLabel: string
  // Data de envio; no futuro, o envio fica agendado.
  sendAt: string
  status: BroadcastStatus
  link: LinkTarget | null
  message?: string
  sentBy?: string
}

/** Base de dados completa da app, tal como está no `data.json` e no `server/db.json`. */
export type AppData = {
  users: User[]
  events: AcademicEvent[]
  registrations: Registration[]
  groups: Group[]
  opportunities: Opportunity[]
  locations: CampusLocation[]
  campusMap: CampusMap
  notifications: AppNotification[]
  broadcasts: Broadcast[]
}
