import type { AcademicEvent, AppData, Registration, RegistrationStatus } from '../types'
import { toTime } from '../utils/format'

const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

export type Participacao = {
  registration: Registration
  event: AcademicEvent
}

export type Participacoes = {
  proximas: Participacao[]
  historico: Participacao[]
  certificados: Participacao[]
}

function isPast(event: AcademicEvent, reference: number) {
  return event.status === 'concluido' || toTime(event.date) < reference
}

export function participacoesDe(db: AppData, userId: string, reference = Date.now()): Participacoes {
  const mine = db.registrations
    .filter((registration) => registration.userId === userId)
    .map((registration) => ({ registration, event: db.events.find((event) => event.id === registration.eventId) }))
    .filter((item): item is Participacao => !!item.event)

  const ascending = (a: Participacao, b: Participacao) => toTime(a.event.date) - toTime(b.event.date)
  const descending = (a: Participacao, b: Participacao) => ascending(b, a)

  const proximas = mine
    .filter(
      ({ registration, event }) =>
        ACTIVE_STATUSES.includes(registration.status) && event.status !== 'cancelado' && !isPast(event, reference),
    )
    .sort(ascending)

  const historico = mine
    .filter(
      ({ registration, event }) =>
        (registration.status === 'confirmada' && isPast(event, reference)) ||
        registration.status === 'cancelada' ||
        registration.status === 'recusada' ||
        (event.status === 'cancelado' && ACTIVE_STATUSES.includes(registration.status)),
    )
    .sort(descending)

  const certificados = mine.filter(({ registration }) => !!registration.certificate).sort(descending)

  return { proximas, historico, certificados }
}

export type Certificado = Participacao & {
  certificate: NonNullable<Registration['certificate']>
}

export function certificadoDe(db: AppData, userId: string, registrationId: string): Certificado | null {
  const registration = db.registrations.find((item) => item.id === registrationId && item.userId === userId)
  if (!registration?.certificate) return null
  const event = db.events.find((item) => item.id === registration.eventId)
  if (!event) return null
  return { registration, event, certificate: registration.certificate }
}
