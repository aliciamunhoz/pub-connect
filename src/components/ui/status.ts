import type { MessageKey } from '../../i18n/translate'
import type { EventStatus, EventType, RegistrationStatus, Role, UserStatus } from '../../types'
import type { BadgeTone } from './Badge'
import type { ChipTone } from './Chip'

/** Rótulo e cor de um estado. */
type StatusStyle = { label: string; tone: BadgeTone }

/** Rótulo e cor de cada estado de inscrição. */
export const REGISTRATION_STATUS: Record<RegistrationStatus, StatusStyle> = {
  confirmada: { label: 'Inscrito', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  'lista-espera': { label: 'Lista de espera', tone: 'warning' },
  recusada: { label: 'Recusada', tone: 'danger' },
  cancelada: { label: 'Cancelado', tone: 'danger' },
}

/** Rótulo de um estado de inscrição. */
export function registrationLabel(status: RegistrationStatus): string {
  // No detalhe do evento, "Pendente" fica mais claro como "A aguardar validação".
  return status === 'pendente' ? 'A aguardar validação' : REGISTRATION_STATUS[status].label
}

/** Rótulo e cor de cada estado de evento. */
export const EVENT_STATUS: Record<EventStatus, StatusStyle> = {
  publicado: { label: 'Publicado', tone: 'success' },
  concluido: { label: 'Concluído', tone: 'success' },
  pendente: { label: 'Pendente', tone: 'warning' },
  rascunho: { label: 'Rascunho', tone: 'warning' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
}

/** Cor do chip de cada tipo de evento. */
export const EVENT_TYPE_TONE: Record<EventType, ChipTone> = {
  // Eventos académicos a azul; culturais e desportivos com cores próprias.
  workshop: 'info',
  palestra: 'info',
  jornada: 'info',
  'feira-emprego': 'info',
  cultural: 'warning',
  desportiva: 'success',
}

/** Rótulo e cor de cada estado de conta. */
export const USER_STATUS: Record<UserStatus, StatusStyle> = {
  ativo: { label: 'Ativo', tone: 'success' },
  inativo: { label: 'Inativo', tone: 'danger' },
  'pedido-pendente': { label: 'Pedido pendente', tone: 'warning' },
}

/** Nome de cada perfil. */
export const ROLE_LABELS: Record<Role, string> = {
  estudante: 'Estudante',
  organizador: 'Organizador',
  admin: 'Administrador',
}

/** Chave de tradução do nome de cada perfil (para os ecrãs já traduzidos). */
export const ROLE_LABEL_KEYS: Record<Role, MessageKey> = {
  estudante: 'perfil.estudante',
  organizador: 'perfil.organizador',
  admin: 'perfil.admin',
}
