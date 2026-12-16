import type { AcademicEvent, AppData, Registration, User } from '../types'
import { toTime } from '../utils/format'
import { isOwnEvent } from './organizador'
import { option, t } from '../i18n/translate'

/** Separadores da gestão de participantes do organizador. */
export type SeparadorParticipantes = 'por-validar' | 'confirmados' | 'presencas' | 'lista-espera'

/** Rótulos dos separadores. */
export const SEPARADORES_PARTICIPANTES: { value: SeparadorParticipantes; label: string }[] = [
  option('por-validar', 'participantes.sepPorValidar'),
  option('confirmados', 'participantes.sepConfirmados'),
  option('presencas', 'participantes.sepPresencas'),
  option('lista-espera', 'participantes.sepEspera'),
]

/** Valida o separador lido do URL. */
export function isSeparadorParticipantes(value: string | null): value is SeparadorParticipantes {
  return SEPARADORES_PARTICIPANTES.some((item) => item.value === value)
}

/** Inscrição com o utilizador correspondente. */
export type Participante = {
  registration: Registration
  user: User
}

/** Evento que o utilizador gere, se existir. */
export function eventoGerido(db: AppData, user: User, eventId: string): AcademicEvent | null {
  const event = db.events.find((item) => item.id === eventId)
  return event && isOwnEvent(user, event) ? event : null
}

/** Participantes do evento agrupados por separador. */
export function participantesDoEvento(db: AppData, eventId: string) {
  const rows: Participante[] = db.registrations
    .filter((registration) => registration.eventId === eventId)
    .map((registration) => ({ registration, user: db.users.find((item) => item.id === registration.userId) }))
    .filter((row): row is Participante => !!row.user)

  // Inscrições mais recentes primeiro; a lista de espera usa a ordem de chegada.
  const newestFirst = (a: Participante, b: Participante) =>
    toTime(b.registration.registeredAt) - toTime(a.registration.registeredAt)
  const oldestFirst = (a: Participante, b: Participante) => -newestFirst(a, b)

  // Cada separador mostra as inscrições num estado diferente.
  return {
    porValidar: rows.filter((row) => row.registration.status === 'pendente').sort(newestFirst),
    confirmados: rows.filter((row) => row.registration.status === 'confirmada').sort(newestFirst),
    listaEspera: rows.filter((row) => row.registration.status === 'lista-espera').sort(oldestFirst),
  }
}

/** Curso abreviado, ano e se é internacional; para staff, o cargo. */
export function cursoLabel(user: User): string {
  if (user.role !== 'estudante') return user.roleLabel
  // Abrevia "Engenharia" para caber na tabela.
  const course = user.course.replace(/^Engenharia\b/, 'Eng.')
  return [course, t('comum.ano', { year: user.year }), user.international ? t('participantes.internacional') : null].filter(Boolean).join(' · ')
}

/** Presentes e ausentes entre os confirmados. */
export function presencasDoEvento(rows: Participante[]) {
  const presentes = rows.filter((row) => row.registration.attendance === 'presente')
  return {
    presentes,
    elegiveis: presentes.filter((row) => row.registration.certificate?.status !== 'valido'),
    comCertificado: presentes.filter((row) => row.registration.certificate?.status === 'valido'),
  }
}

/** Converte `HH:MM` em minutos. */
function minutes(time: string) {
  const [hours, mins] = time.split(':').map(Number)
  return hours * 60 + mins
}

/** Duração do evento em horas, usada como carga horária sugerida do certificado. */
export function horasDoEvento(event: AcademicEvent): number | null {
  const start = minutes(event.date.slice(11, 16))
  const lastProgram = event.program.at(-1)?.time
  // Sem hora de fim, assume 1 hora depois do último ponto do programa.
  const end = event.endTime ? minutes(event.endTime) : lastProgram ? minutes(lastProgram) + 60 : null
  // Sem dados suficientes, o organizador indica a carga horária à mão.
  if (end === null || end <= start) return null
  // Arredonda à meia hora.
  return Math.round(((end - start) / 60) * 2) / 2
}

/** Nomes dos participantes selecionados. */
export function nomesSelecionados(rows: Participante[], ids: string[]): string[] {
  return rows.filter((row) => ids.includes(row.registration.id)).map((row) => row.user.name)
}
