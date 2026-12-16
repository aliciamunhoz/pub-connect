import { t } from '../../i18n/translate'
import type { MessageKey } from '../../i18n/translate'
import type { EventStatus, EventType, RegistrationStatus, Role, UserStatus } from '../../types'
import type { BadgeTone } from './Badge'
import type { ChipTone } from './Chip'

/** Rótulo e cor de um estado. */
type StatusStyle = { label: string; tone: BadgeTone }

/**
 * Cria um estado cujo `label` é traduzido no momento em que é lido (getter), no idioma atual.
 * Assim todos os sítios que já usam `X_STATUS[estado].label` mudam de idioma sem alterações.
 */
function statusStyle(key: MessageKey, tone: BadgeTone): StatusStyle {
  return {
    get label() {
      return t(key)
    },
    tone,
  }
}

/** Rótulo e cor de cada estado de inscrição. */
export const REGISTRATION_STATUS: Record<RegistrationStatus, StatusStyle> = {
  confirmada: statusStyle('estadoInscricao.confirmada', 'success'),
  pendente: statusStyle('estadoInscricao.pendente', 'warning'),
  'lista-espera': statusStyle('estadoInscricao.lista-espera', 'warning'),
  recusada: statusStyle('estadoInscricao.recusada', 'danger'),
  cancelada: statusStyle('estadoInscricao.cancelada', 'danger'),
}

/** Rótulo de um estado de inscrição. */
export function registrationLabel(status: RegistrationStatus): string {
  // No detalhe do evento, "Pendente" fica mais claro como "A aguardar validação".
  return status === 'pendente' ? t('estadoInscricao.aguardarValidacao') : REGISTRATION_STATUS[status].label
}

/** Rótulo e cor de cada estado de evento. */
export const EVENT_STATUS: Record<EventStatus, StatusStyle> = {
  publicado: statusStyle('estadoEvento.publicado', 'success'),
  concluido: statusStyle('estadoEvento.concluido', 'success'),
  pendente: statusStyle('estadoEvento.pendente', 'warning'),
  rascunho: statusStyle('estadoEvento.rascunho', 'warning'),
  cancelado: statusStyle('estadoEvento.cancelado', 'danger'),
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
  ativo: statusStyle('estadoConta.ativo', 'success'),
  inativo: statusStyle('estadoConta.inativo', 'danger'),
  'pedido-pendente': statusStyle('estadoConta.pedido-pendente', 'warning'),
}

/** Nome de cada perfil, traduzido no momento em que é lido (getters), no idioma atual. */
export const ROLE_LABELS: Record<Role, string> = {
  get estudante() {
    return t('perfil.estudante')
  },
  get organizador() {
    return t('perfil.organizador')
  },
  get admin() {
    return t('perfil.admin')
  },
}

/** Chave de tradução do nome de cada perfil (para os ecrãs já traduzidos). */
export const ROLE_LABEL_KEYS: Record<Role, MessageKey> = {
  estudante: 'perfil.estudante',
  organizador: 'perfil.organizador',
  admin: 'perfil.admin',
}
