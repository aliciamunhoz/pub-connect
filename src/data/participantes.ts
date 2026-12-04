import type { AcademicEvent, AppData, Registration, User } from '../types'
import { toTime } from '../utils/format'
import { isOwnEvent } from './organizador'

export type SeparadorParticipantes = 'por-validar' | 'confirmados' | 'presencas' | 'lista-espera'

export const SEPARADORES_PARTICIPANTES: { value: SeparadorParticipantes; label: string }[] = [
  { value: 'por-validar', label: 'Por validar' },
  { value: 'confirmados', label: 'Confirmados' },
  { value: 'presencas', label: 'Presenças' },
  { value: 'lista-espera', label: 'Lista de espera' },
]

export function isSeparadorParticipantes(value: string | null): value is SeparadorParticipantes {
  return SEPARADORES_PARTICIPANTES.some((item) => item.value === value)
}

export type Participante = {
  registration: Registration
  user: User
}

export function eventoGerido(db: AppData, user: User, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  return event && isOwnEvent(user, event) ? event : null
}

export function participantesDoEvento(db: AppData, eventId: string) {
  const rows: Participante[] = db.registrations
    .filter((registration) => registration.eventId === eventId)
    .map((registration) => ({ registration, user: db.users.find((item) => item.id === registration.userId) }))
    .filter((row): row is Participante => !!row.user)

  const newestFirst = (a: Participante, b: Participante) =>
    toTime(b.registration.registeredAt) - toTime(a.registration.registeredAt)
  const oldestFirst = (a: Participante, b: Participante) => -newestFirst(a, b)

  return {
    porValidar: rows.filter((row) => row.registration.status === 'pendente').sort(newestFirst),
    confirmados: rows.filter((row) => row.registration.status === 'confirmada').sort(newestFirst),
    listaEspera: rows.filter((row) => row.registration.status === 'lista-espera').sort(oldestFirst),
  }
}

export function cursoLabel(user: User): string {
  if (user.role !== 'estudante') return user.roleLabel
  const course = user.course.replace(/^Engenharia\b/, 'Eng.')
  return [course, `${user.year}.º ano`, user.international ? 'Internacional' : null].filter(Boolean).join(' · ')
}

export function presencasDoEvento(rows: Participante[]) {
  const presentes = rows.filter((row) => row.registration.attendance === 'presente')
  return {
    presentes,
    elegiveis: presentes.filter((row) => row.registration.certificate?.status !== 'valido'),
    comCertificado: presentes.filter((row) => row.registration.certificate?.status === 'valido'),
  }
}

function minutes(time: string) {
  const [hours, mins] = time.split(':').map(Number)
  return hours * 60 + mins
}

export function horasDoEvento(event: AcademicEvent): number | null {
  const start = minutes(event.date.slice(11, 16))
  const lastProgram = event.program.at(-1)?.time
  const end = event.endTime ? minutes(event.endTime) : lastProgram ? minutes(lastProgram) + 60 : null
  if (end === null || end <= start) return null
  return Math.round(((end - start) / 60) * 2) / 2
}

export function nomesSelecionados(rows: Participante[], ids: string[]): string[] {
  return rows.filter((row) => ids.includes(row.registration.id)).map((row) => row.user.name)
}
