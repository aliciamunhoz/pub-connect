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
import type { Role } from '../../types'

/** Entrada do menu lateral. */
export type NavItem = {
  label: string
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

/** Nome de cada perfil mostrado no menu. */
export const PROFILE_LABELS: Record<Role, string> = {
  estudante: 'Perfil: Estudante',
  organizador: 'Perfil: Organizador',
  admin: 'Perfil: Administrador',
}

/** Entradas do menu lateral de cada perfil. */
export const NAV: Record<Role, NavItem[]> = {
  // `also` lista outros caminhos em que o item também deve aparecer ativo.
  estudante: [
    { label: 'Página inicial', path: '/estudante', icon: House },
    { label: 'Agenda Académica', path: '/estudante/agenda', icon: Calendar, also: ['/estudante/eventos'] },
    { label: 'As Minhas Participações', path: '/estudante/participacoes', icon: ClipboardCheck },
    { label: 'Grupos e Comunidades', path: '/estudante/grupos', icon: Users },
    { label: 'Oportunidades', path: '/estudante/oportunidades', icon: Briefcase },
    { label: 'Mapa do Campus', path: '/estudante/mapa', icon: MapPin },
    { label: 'Notificações', path: '/estudante/notificacoes', icon: Bell },
    { label: 'Perfil', path: '/estudante/perfil', icon: User },
  ],
  organizador: [
    { label: 'Página inicial', path: '/organizador', icon: House },
    { label: 'Agenda Académica', path: '/organizador/agenda', icon: Calendar },
    { label: 'Os Meus Eventos', path: '/organizador/eventos', icon: CalendarPlus },
    { label: 'Grupos e Comunidades', path: '/organizador/grupos', icon: Users },
    { label: 'Oportunidades', path: '/organizador/oportunidades', icon: Briefcase },
    { label: 'Mapa do Campus', path: '/organizador/mapa', icon: MapPin },
    { label: 'Notificações', path: '/organizador/notificacoes', icon: Bell },
  ],
  admin: [
    { label: 'Página inicial', path: '/admin', icon: House },
    { label: 'Utilizadores', path: '/admin/utilizadores', icon: UserCog },
    { label: 'Eventos', path: '/admin/eventos', icon: Calendar },
    { label: 'Grupos e Comunidades', path: '/admin/grupos', icon: Users },
    { label: 'Mapa do Campus', path: '/admin/mapa', icon: MapPin },
    { label: 'Oportunidades', path: '/admin/oportunidades', icon: Briefcase },
    { label: 'Notificações', path: '/admin/notificacoes', icon: Bell },
  ],
}
