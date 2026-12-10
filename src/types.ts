export type Role = 'estudante' | 'organizador' | 'admin'

export type UserStatus = 'ativo' | 'inativo' | 'pedido-pendente'

export type Language = 'pt' | 'en'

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

export type ProfilePrivacy = {
  visible: boolean
  showContact: boolean
  suggestions: boolean
}

export type Permission =
  | 'criar-eventos'
  | 'validar-inscricoes'
  | 'cancelar-eventos'
  | 'criar-grupos'
  | 'moderar-grupos'
  | 'notificar-membros'
  | 'publicar-oportunidades'

export type UserHistoryEntry = {
  id: string
  title: string
  by: string
  at: string
}

type BaseUser = {
  id: string
  roleLabel: string
  name: string
  initials: string
  email: string
  status: UserStatus
  language?: Language
  interests?: string[]
  notificationPrefs?: NotificationPrefs
  avatar?: string
  privacy?: ProfilePrivacy
  permissions?: Permission[]
  scopeGroupId?: string | null
  validUntil?: string | null
  createdAt?: string
  history?: UserHistoryEntry[]
}

export type StudentUser = BaseUser & {
  role: 'estudante'
  course: string
  year: number
  international: boolean
}

export type StaffUser = BaseUser & {
  role: 'organizador' | 'admin'
  entity: string
  position: string
  bio: string
  contact: string
  linkedin: string
}

export type User = StudentUser | StaffUser

export type EventType = 'workshop' | 'palestra' | 'jornada' | 'feira-emprego' | 'cultural' | 'desportiva'

export type EventStatus = 'rascunho' | 'pendente' | 'publicado' | 'cancelado' | 'concluido'

export type CapacityUnit = 'vagas' | 'equipas'

export type ProgramItem = {
  time: string
  title: string
}

export type AcademicEvent = {
  id: string
  title: string
  type: EventType
  typeLabel: string
  interests?: string[]
  date: string
  location: string | null
  locationId: string | null
  organizer: string
  createdBy: string | null
  status: EventStatus
  capacity: number | null
  registered: number | null
  capacityUnit: CapacityUnit
  pendingValidation: number
  waitlist: number
  price: string
  certificate: boolean
  description: string
  program: ProgramItem[]
  endTime?: string
  cover?: EventCover
  requiresValidation?: boolean
  reminder24h?: boolean
  submittedAt?: string
  registrationDeadline?: string
  audience?: string[]
}

export type EventCover = {
  src: string
  alt: string
  fileName: string
  width: number
  height: number
  sizeBytes: number
}

export type RegistrationStatus = 'pendente' | 'confirmada' | 'lista-espera' | 'recusada' | 'cancelada'

export type Attendance = 'presente' | 'ausente'

export type Certificate = {
  code: string
  status: 'valido' | 'revogado'
  durationHours?: number
}

export type Registration = {
  id: string
  eventId: string
  userId: string
  status: RegistrationStatus
  registeredAt: string
  attendance: Attendance | null
  checkInAt?: string
  presenceConfirmedAt?: string
  certificate?: Certificate
}

export type GroupType = 'grupo-estudo' | 'nucleo' | 'associacao' | 'clube'

export type GroupAccess = 'livre' | 'pedido'

export type GroupStatus = 'rascunho' | 'pendente' | 'ativo' | 'arquivado'

export type JoinRequest = {
  userId: string
  requestedAt: string
  status: 'pendente' | 'aceite' | 'recusado'
}

export type GroupSession = {
  id: string
  title: string
  date: string
  location: string
  capacity: number | null
  registered: number | null
  attendeeIds?: string[]
}

export type GroupFrequency = 'semanal' | 'quinzenal' | 'mensal'

export type GroupVisibility = 'publico' | 'convite'

export type GroupMeeting = {
  frequency: GroupFrequency
  weekday: number
  time: string
  locationId: string | null
  location: string
  online: boolean
  onlineUrl?: string
}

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
  membersCount: number
  access: GroupAccess
  accessLabel: string
  managerId: string | null
  memberIds: string[]
  joinRequests: JoinRequest[]
  sessions: GroupSession[]
  eventIds: string[]
  status: GroupStatus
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
  headquartersId?: string | null
}

export type OpportunityType = 'estagio' | 'voluntariado' | 'bolsa' | 'investigacao' | 'mobilidade'

export type OpportunityStatus = 'rascunho' | 'ativa' | 'arquivada'

export type OpportunityDetails = {
  kind?: string
  duration?: string
  location?: string
  start?: string
}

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

export type LocationCategory = 'edificios' | 'salas' | 'bibliotecas' | 'cantinas' | 'servicos' | 'estudo'

export type MapPoint = {
  x: number
  y: number
}

export type MapArea = MapPoint & {
  width: number
  height: number
}

export type CampusLocation = MapPoint & {
  id: string
  name: string
  category: LocationCategory
  categoryLabel: string
  building: string | null
  hours: string | null
  info: string[] | null
  area: MapArea
  shape?: MapArea[]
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
  status?: 'publicado' | 'rascunho'
  createdAt?: string
}

export type CampusMap = {
  width: number
  height: number
  youAreHere: MapPoint
}

export type LinkTarget = {
  type: 'event' | 'group' | 'opportunity' | 'location'
  id: string
}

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

export type AppNotification = {
  id: string
  userId: string
  title: string
  category: NotificationCategory
  categoryLabel: string
  createdAt: string
  read: boolean
  link: LinkTarget | null
  message?: string
}

export type BroadcastType = 'evento' | 'lembrete' | 'recomendacao' | 'aviso'

export type BroadcastChannel = 'app' | 'app-email'

export type BroadcastStatus = 'agendada' | 'enviada' | 'automatica'

export type Broadcast = {
  id: string
  title: string
  type: BroadcastType
  typeLabel: string
  audience: string
  recipients: number
  channel: BroadcastChannel
  channelLabel: string
  sendAt: string
  status: BroadcastStatus
  link: LinkTarget | null
  message?: string
  sentBy?: string
}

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
