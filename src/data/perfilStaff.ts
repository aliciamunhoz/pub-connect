import type { AppData, Language, StaffUser } from '../types'
import { toTime } from '../utils/format'
import { LOGO_MAX_BYTES } from './nucleo'
import { preferenciasDe } from './notificacoes'
import { loadDb, saveDb } from './store'
import { requireRole } from './utils'

export const BIO_MAX = 160

export const IDIOMAS: { value: Language; label: string }[] = [
  { value: 'pt', label: 'Português (PT)' },
  { value: 'en', label: 'English (EN)' },
]

export type PerfilStaffForm = {
  name: string
  avatar: string
  entity: string
  position: string
  bio: string
  language: Language
  contact: string
  linkedin: string
  interests: string[]
  visible: boolean
  showContact: boolean
  suggestions: boolean
  notifyApp: boolean
  weeklyEmail: boolean
  recommendations: boolean
}

export type CampoPerfilStaff = 'name' | 'bio' | 'contact' | 'linkedin'

export type ErrosPerfilStaff = Partial<Record<CampoPerfilStaff, string>>

export const CAMPOS_PERFIL_STAFF: CampoPerfilStaff[] = ['name', 'bio', 'contact', 'linkedin']

export type RotulosPerfilStaff = {
  entity: string
  position: string
  contact: string
  contactPlaceholder: string
  showContact: string
}

export function rotulosDoPerfil(user: StaffUser): RotulosPerfilStaff {
  if (user.role === 'admin') {
    return {
      entity: 'Serviço',
      position: 'Cargo',
      contact: 'Telefone / extensão',
      contactPlaceholder: 'Ext. 0000',
      showContact: 'Mostrar email e extensão no perfil',
    }
  }
  return {
    entity: 'Núcleo / entidade',
    position: 'Função no núcleo',
    contact: 'Contacto do núcleo',
    contactPlaceholder: 'nucleo@upb.pt',
    showContact: 'Mostrar email e contacto do núcleo no perfil',
  }
}

export function formularioDoPerfilStaff(user: StaffUser): PerfilStaffForm {
  const prefs = preferenciasDe(user)
  return {
    name: user.name,
    avatar: user.avatar ?? '',
    entity: user.entity,
    position: user.position,
    bio: user.bio,
    language: user.language ?? 'pt',
    contact: user.contact,
    linkedin: user.linkedin,
    interests: [...(user.interests ?? [])],
    visible: user.privacy?.visible ?? true,
    showContact: user.privacy?.showContact ?? true,
    suggestions: user.privacy?.suggestions ?? false,
    notifyApp: prefs.app,
    weeklyEmail: prefs.email,
    recommendations: prefs.recomendacoes,
  }
}

function opcoes(values: (string | undefined)[]): { value: string; label: string }[] {
  return [...new Set(values.map((value) => value?.trim() ?? '').filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'pt'))
    .map((value) => ({ value, label: value }))
}

export function entidadesDisponiveis(db: AppData, user: StaffUser): { value: string; label: string }[] {
  const staff = db.users.flatMap((item) => (item.role === user.role ? [item.entity] : []))
  const groups = user.role === 'organizador' ? db.groups.filter((group) => group.status === 'ativo').map((group) => group.name) : []
  return opcoes([user.entity, ...staff, ...groups])
}

export function cargosDisponiveis(db: AppData, user: StaffUser): { value: string; label: string }[] {
  const base =
    user.role === 'admin'
      ? ['Técnica superior', 'Técnico superior', 'Coordenador', 'Coordenadora', 'Diretor de serviços', 'Diretora de serviços']
      : ['Presidente', 'Vice-presidente', 'Tesoureiro', 'Tesoureira', 'Secretário', 'Secretária', 'Vogal', 'Responsável', 'Docente']
  const staff = db.users.flatMap((item) => (item.role === user.role ? [item.position] : []))
  return opcoes([user.position, ...base, ...staff])
}

export function interessesDoPerfil(user: StaffUser, form: PerfilStaffForm): string[] {
  return [...new Set([...(user.interests ?? []), ...form.interests])]
}

export function papelDoPerfil(user: StaffUser): string {
  return user.role === 'admin' ? 'Administrador' : 'Organizador'
}

export function iniciais(name: string, fallback: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  const first = parts[0][0]
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return `${first}${last}`.toUpperCase()
}

export function resumoDeAtividade(db: AppData, user: StaffUser, reference = Date.now()): string {
  if (user.role === 'admin') return 'Gere: agenda académica · Centro de Oportunidades'
  const events = db.events
    .filter((event) => event.createdBy === user.id && event.status === 'publicado' && toTime(event.date) >= reference)
    .sort((a, b) => toTime(a.date) - toTime(b.date))
    .slice(0, 2)
    .map((event) => event.title)
  return events.length ? `Organiza: ${events.join(' · ')}` : 'Sem eventos agendados'
}

export function erroDaFoto(file: File): string | null {
  const byExtension = /\.(jpe?g|png)$/i.test(file.name)
  if (!['image/jpeg', 'image/png'].includes(file.type) && !byExtension) return 'Erro: formato não suportado. Usa PNG ou JPG.'
  if (file.size > LOGO_MAX_BYTES) return 'Erro: a foto tem mais de 2 MB.'
  return null
}

export function validarPerfilStaff(form: PerfilStaffForm): ErrosPerfilStaff {
  const errors: ErrosPerfilStaff = {}
  const name = form.name.trim()
  if (!name) errors.name = 'Erro: indica o teu nome completo'
  else if (name.length < 3) errors.name = 'Erro: o nome tem de ter pelo menos 3 caracteres'
  else if (name.length > 80) errors.name = 'Erro: o nome pode ter no máximo 80 caracteres'

  if (form.bio.trim().length > BIO_MAX) errors.bio = `Erro: a bio pode ter no máximo ${BIO_MAX} caracteres`

  if (form.contact.trim().length > 60) errors.contact = 'Erro: o contacto pode ter no máximo 60 caracteres'

  const linkedin = form.linkedin.trim()
  if (linkedin && (/\s/.test(linkedin) || !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(linkedin))) {
    errors.linkedin = 'Erro: indica um endereço válido, por exemplo linkedin.com/in/nome'
  }
  return errors
}

export async function atualizarPerfilStaff(userId: string, form: PerfilStaffForm): Promise<StaffUser> {
  const db = await loadDb()
  const user = requireRole(db, userId, ['admin', 'organizador'])
  if (user.role === 'estudante') throw new Error('Não tens permissão para esta ação.')
  const errors = validarPerfilStaff(form)
  const first = CAMPOS_PERFIL_STAFF.find((field) => errors[field])
  if (first) throw new Error(errors[first])

  user.name = form.name.trim()
  user.initials = iniciais(user.name, user.initials)
  user.avatar = form.avatar || undefined
  user.entity = form.entity.trim() || user.entity
  user.position = form.position.trim() || user.position
  user.bio = form.bio.trim()
  user.language = form.language
  user.contact = form.contact.trim()
  user.linkedin = form.linkedin.trim()
  user.interests = [...new Set(form.interests)]
  user.privacy = { visible: form.visible, showContact: form.showContact, suggestions: form.suggestions }
  user.notificationPrefs = {
    ...preferenciasDe(user),
    app: form.notifyApp,
    email: form.weeklyEmail,
    recomendacoes: form.recommendations,
  }
  saveDb(db)
  return user
}
