import type { EventStatus, EventType, RegistrationStatus, Role, UserStatus } from '../../types'
import type { BadgeTone } from './Badge'
import type { ChipTone } from './Chip'

type StatusStyle = { label: string; tone: BadgeTone }

export const REGISTRATION_STATUS: Record<RegistrationStatus, StatusStyle> = {
  confirmada: { label: 'Inscrito', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  'lista-espera': { label: 'Lista de espera', tone: 'warning' },
  recusada: { label: 'Recusada', tone: 'danger' },
  cancelada: { label: 'Cancelado', tone: 'danger' },
}

export function registrationLabel(status: RegistrationStatus): string {
  return status === 'pendente' ? 'A aguardar validação' : REGISTRATION_STATUS[status].label
}

export const EVENT_STATUS: Record<EventStatus, StatusStyle> = {
  publicado: { label: 'Publicado', tone: 'success' },
  concluido: { label: 'Concluído', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  rascunho: { label: 'Rascunho', tone: 'warning' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
}

export const EVENT_TYPE_TONE: Record<EventType, ChipTone> = {
  workshop: 'info',
  palestra: 'info',
  jornada: 'info',
  'feira-emprego': 'info',
  cultural: 'warning',
  desportiva: 'success',
}

export const USER_STATUS: Record<UserStatus, StatusStyle> = {
  ativo: { label: 'Ativo', tone: 'success' },
  inativo: { label: 'Inativo', tone: 'danger' },
  'pedido-pendente': { label: 'Pedido pendente', tone: 'warning' },
}

export const ROLE_LABELS: Record<Role, string> = {
  estudante: 'Estudante',
  organizador: 'Organizador',
  admin: 'Administrador',
}
