import type { AppData, User } from '../types'
import { t } from '../i18n/translate'

/** Opções de ano curricular. */
export const YEAR_OPTIONS = [1, 2, 3, 4, 5].map((year) => ({
  value: String(year),
  // Getter: o rótulo segue o idioma atual.
  get label() {
    return t('comum.ano', { year })
  },
}))

/** Interesses que o estudante pode escolher (os seus e os de eventos e grupos). */
export function interessesDisponiveis(db: AppData, user: User): string[] {
  // Junta os interesses do estudante com os usados em eventos, grupos e oportunidades, sem repetidos.
  const all = new Set<string>(user.interests ?? [])
  db.events.forEach((item) => item.interests?.forEach((interest) => all.add(interest)))
  db.groups.forEach((item) => item.interests?.forEach((interest) => all.add(interest)))
  db.opportunities.forEach((item) => item.tags.forEach((tag) => all.add(tag)))
  return [...all].sort((a, b) => a.localeCompare(b, 'pt'))
}

/** Cursos conhecidos, incluindo o atual. */
export function cursosDisponiveis(db: AppData, current: string): string[] {
  // Inclui sempre o curso atual, mesmo que mais ninguém o tenha.
  const all = new Set<string>([current])
  db.users.forEach((item) => {
    if (item.role === 'estudante') all.add(item.course)
  })
  return [...all].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt'))
}
