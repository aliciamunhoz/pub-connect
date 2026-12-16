import {
  Bell,
  Briefcase,
  Calendar,
  CalendarPlus,
  ClipboardCheck,
  House,
  MapPin,
  User,
  UserCog,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { MessageKey } from '../../i18n/translate'
import type { Role } from '../../types'

/** Entrada do menu lateral. O texto é a chave de tradução, para o menu mudar com o idioma. */
export type NavItem = {
  labelKey: MessageKey
  path: string
  icon: LucideIcon
  also?: string[]
}

/** Página inicial de cada perfil, para onde se vai depois do login. */
export const ROLE_HOME: Record<Role, string> = {
  estudante: '/estudante',
  organizador: '/organizador',
  admin: '/admin',
}

/** Chave de tradução do nome de cada perfil mostrado no menu (ex.: "Perfil: Estudante"). */
export const PROFILE_LABEL_KEYS: Record<Role, MessageKey> = {
  estudante: 'perfil.etiqueta.estudante',
  organizador: 'perfil.etiqueta.organizador',
  admin: 'perfil.etiqueta.admin',
}

/** Entradas do menu lateral de cada perfil. */
export const NAV: Record<Role, NavItem[]> = {
  // `also` lista outros caminhos em que o item também deve aparecer ativo.
  estudante: [
    { labelKey: 'menu.paginaInicial', path: '/estudante', icon: House },
    { labelKey: 'menu.agenda', path: '/estudante/agenda', icon: Calendar, also: ['/estudante/eventos'] },
    { labelKey: 'menu.participacoes', path: '/estudante/participacoes', icon: ClipboardCheck },
    { labelKey: 'menu.grupos', path: '/estudante/grupos', icon: Users },
    { labelKey: 'menu.oportunidades', path: '/estudante/oportunidades', icon: Briefcase },
    { labelKey: 'menu.mapa', path: '/estudante/mapa', icon: MapPin },
    { labelKey: 'menu.notificacoes', path: '/estudante/notificacoes', icon: Bell },
    { labelKey: 'menu.perfil', path: '/estudante/perfil', icon: User },
  ],
  organizador: [
    { labelKey: 'menu.paginaInicial', path: '/organizador', icon: House },
    { labelKey: 'menu.agenda', path: '/organizador/agenda', icon: Calendar },
    { labelKey: 'menu.meusEventos', path: '/organizador/eventos', icon: CalendarPlus },
    { labelKey: 'menu.grupos', path: '/organizador/grupos', icon: Users },
    { labelKey: 'menu.oportunidades', path: '/organizador/oportunidades', icon: Briefcase },
    { labelKey: 'menu.mapa', path: '/organizador/mapa', icon: MapPin },
    { labelKey: 'menu.notificacoes', path: '/organizador/notificacoes', icon: Bell },
  ],
  admin: [
    { labelKey: 'menu.paginaInicial', path: '/admin', icon: House },
    { labelKey: 'menu.utilizadores', path: '/admin/utilizadores', icon: UserCog },
    { labelKey: 'menu.eventos', path: '/admin/eventos', icon: Calendar },
    { labelKey: 'menu.grupos', path: '/admin/grupos', icon: Users },
    { labelKey: 'menu.mapa', path: '/admin/mapa', icon: MapPin },
    { labelKey: 'menu.oportunidades', path: '/admin/oportunidades', icon: Briefcase },
    { labelKey: 'menu.notificacoes', path: '/admin/notificacoes', icon: Bell },
  ],
}
