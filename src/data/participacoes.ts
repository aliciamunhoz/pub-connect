import type { AcademicEvent, AppData, Registration, RegistrationStatus } from '../types'
import { toTime } from '../utils/format'

/** Estados que contam como inscrição ativa. */
const ACTIVE_STATUSES: RegistrationStatus[] = ['pendente', 'confirmada', 'lista-espera']

/** Inscrição do estudante com o evento correspondente. */
export type Participacao = {
  registration: Registration
  event: AcademicEvent
}

/** Participações separadas em próximas e passadas. */
export type Participacoes = {
  proximas: Participacao[]
  historico: Participacao[]
  certificados: Participacao[]
}

/** Evento já concluído ou com data no passado. */
function isPast(event: AcademicEvent, reference: number) {
  return event.status === 'concluido' || toTime(event.date) < reference
}

/** Participações do estudante, separadas em próximas e passadas. */
export function participacoesDe(db: AppData, userId: string, reference = Date.now()): Participacoes {
  const mine = db.registrations
    .filter((registration) => registration.userId === userId)
    .map((registration) => ({ registration, event: db.events.find((event) => event.id === registration.eventId) }))
    .filter((item): item is Participacao => !!item.event)

  // Próximas: da mais próxima para a mais distante; histórico e certificados: da mais recente para a mais antiga.
  const ascending = (a: Participacao, b: Participacao) => toTime(a.event.date) - toTime(b.event.date)
  const descending = (a: Participacao, b: Participacao) => ascending(b, a)

  // Próximas: inscrições ativas em eventos que não foram cancelados e ainda não aconteceram.
  const proximas = mine
    .filter(
      ({ registration, event }) =>
        ACTIVE_STATUSES.includes(registration.status) && event.status !== 'cancelado' && !isPast(event, reference),
    )
    .sort(ascending)

  // Histórico: tudo o resto (eventos passados, cancelados ou inscrições canceladas).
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

/** Participação com certificado emitido. */
export type Certificado = Participacao & {
  certificate: NonNullable<Registration['certificate']>
}

/** Certificado de uma inscrição do estudante, se existir. */
export function certificadoDe(db: AppData, userId: string, registrationId: string): Certificado | null {
  // Confirma que a inscrição pertence ao estudante, para não abrir certificados de outros.
  const registration = db.registrations.find((item) => item.id === registrationId && item.userId === userId)
  if (!registration?.certificate) return null
  const event = db.events.find((item) => item.id === registration.eventId)
  if (!event) return null
  return { registration, event, certificate: registration.certificate }
}
