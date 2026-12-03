import type { AppData, User } from '../types'

export const YEAR_OPTIONS = [1, 2, 3, 4, 5].map((year) => ({ value: String(year), label: `${year}.º ano` }))

export function interessesDisponiveis(db: AppData, user: User): string[] {
  const all = new Set<string>(user.interests ?? [])
  db.events.forEach((item) => item.interests?.forEach((interest) => all.add(interest)))
  db.groups.forEach((item) => item.interests?.forEach((interest) => all.add(interest)))
  db.opportunities.forEach((item) => item.tags.forEach((tag) => all.add(tag)))
  return [...all].sort((a, b) => a.localeCompare(b, 'pt'))
}

export function cursosDisponiveis(db: AppData, current: string): string[] {
  const all = new Set<string>([current])
  db.users.forEach((item) => {
    if (item.role === 'estudante') all.add(item.course)
  })
  return [...all].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt'))
}
