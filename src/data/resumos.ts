import type {
  AcademicEvent,
  AppData,
  Broadcast,
  CampusLocation,
  Group,
  GroupStatus,
  Opportunity,
  User,
} from '../types'
import type { BadgeTone } from '../components/ui/Badge'
import { EVENT_STATUS, ROLE_LABELS, USER_STATUS } from '../components/ui/status'
import {
  audienceLabel,
  broadcastAudienceLabel,
  broadcastChannelLabel,
  broadcastTypeLabel,
  eventTypeLabel,
  groupAccessLabel,
  groupTypeLabel,
  interestLabel,
  opportunityTypeLabel,
} from '../i18n/labels'
import { amenityLabel, buildingLabel, dayLabel, floorLabel, hoursLabel, locationCategoryLabel } from '../i18n/labels'
import { t } from '../i18n/translate'
import { formatDate, formatTime } from '../utils/format'
import { FREQUENCY_OPTIONS, horarioLabel } from './formularioGrupo'
import { PERMISSION_GROUPS } from './formularioUtilizador'
import { preferenciasDe } from './notificacoes'
import { BROADCAST_STATUS, numero } from './notificacoesAdmin'
import { OPPORTUNITY_STATUS } from './oportunidadesAdmin'
import { IDIOMAS } from './perfilStaff'

/**
 * Uma linha do resumo: rótulo e valor já formatado.
 * `compare` é opcional e serve para comparar valores que o texto não distingue
 * (ex.: trocar um logótipo por outro mostra sempre "Com logótipo").
 * `full` é opcional e guarda o texto completo de uma descrição cortada, para detetar mudanças depois do corte.
 */
export type LinhaResumo = { label: string; value: string; compare?: string; full?: string }

/** Badge de estado mostrado no topo do resumo. */
export type EstadoResumo = { label: string; tone: BadgeTone }

/** Resumo do que foi gravado, mostrado no modal de confirmação. Os textos ficam no idioma em que foi criado. */
export type ResumoGravado = { status?: EstadoResumo; rows: LinhaResumo[] }

/** Campo que mudou numa edição: valor antes e depois. */
export type Alteracao = { label: string; before: string; after: string }

/** Valor mostrado para campos vazios. */
const VAZIO = '—'

/** Tom do badge de cada estado de grupo (o texto é traduzido em `groupStatus`). */
const GROUP_STATUS_TONE: Record<GroupStatus, BadgeTone> = {
  ativo: 'success',
  pendente: 'warning',
  rascunho: 'warning',
  arquivado: 'danger',
}

/** Badge do estado de um grupo, no idioma atual. */
function groupStatus(status: GroupStatus): EstadoResumo {
  return { label: t(`estadoGrupo.${status}`), tone: GROUP_STATUS_TONE[status] }
}

/** Badge de local publicado ou rascunho (usa os mesmos textos dos estados de evento). */
function locationStatus(status: 'publicado' | 'rascunho'): EstadoResumo {
  return { label: t(`estadoEvento.${status}`), tone: status === 'publicado' ? 'success' : 'warning' }
}

/** Rótulo de uma permissão no idioma atual (lido na hora, para não ficar fixo no idioma do arranque). */
function permissionLabel(permission: string): string | undefined {
  return PERMISSION_GROUPS.flatMap((group) => group.items).find((item) => item.value === permission)?.label
}

/** Texto aparado ou `—`. */
function texto(value: string | null | undefined): string {
  const clean = value?.trim()
  return clean ? clean : VAZIO
}

/** Texto cortado com reticências, para descrições longas. */
function curto(value: string | null | undefined, max = 90): string {
  // Junta as linhas num só parágrafo e corta, para o resumo não ficar enorme.
  const clean = texto(value).replace(/\s+/g, ' ')
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

/**
 * Linha de um texto longo (descrição, resumo, bio…): mostra-o cortado, mas guarda o texto completo
 * para que uma alteração depois do corte também conte como alteração.
 */
function longo(label: string, value: string | null | undefined): LinhaResumo {
  const full = texto(value).replace(/\s+/g, ' ')
  return { label, value: curto(value), full }
}

/**
 * Excerto à volta da primeira diferença entre dois textos, com reticências antes e depois.
 * Usado quando os dois textos cortados são iguais e a mudança só aparece mais à frente.
 */
function trecho(text: string, from: number, max = 90): string {
  // Começa um pouco antes da diferença, para dar contexto.
  const start = Math.max(0, from - 20)
  const slice = text.slice(start, start + max - 2).trim()
  return `${start > 0 ? '…' : ''}${slice}${start + max - 2 < text.length ? '…' : ''}`
}

/** Posição do primeiro carácter diferente entre dois textos. */
function primeiraDiferenca(a: string, b: string): number {
  let index = 0
  while (index < a.length && index < b.length && a[index] === b[index]) index += 1
  return index
}

/** Valores separados por vírgulas, ignorando os vazios. */
function lista(values: (string | null | undefined | false)[] | undefined): string {
  // Ignora valores vazios ou `false` (ex.: opções desligadas).
  const items = (values ?? []).filter((value): value is string => Boolean(value))
  return items.length > 0 ? items.join(', ') : VAZIO
}

/** "Sim" ou "Não", no idioma atual. */
function simNao(value: boolean | undefined): string {
  return value ? t('comum.sim') : t('comum.nao')
}

/** Número ou o texto alternativo quando não há valor (ex.: "Sem limite"). */
function numeroOu(value: number | null | undefined, fallback: string): string {
  return value === null || value === undefined ? fallback : String(value)
}

/** Converte pares `[rótulo, valor]` em linhas do resumo. */
function linhas(entries: ([string, string] | [string, string, string] | LinhaResumo)[]): LinhaResumo[] {
  return entries.map((entry) => {
    // Linhas já construídas (ex.: textos longos com `longo`) passam tal como estão.
    if (!Array.isArray(entry)) return entry
    // O terceiro elemento, quando existe, é a chave de comparação (`compare`).
    const [label, value, compare] = entry
    return compare === undefined ? { label, value } : { label, value, compare }
  })
}

/** Linha de uma imagem (foto ou logótipo): mostra se existe e compara pela própria imagem. */
function imagem(label: string, src: string | undefined, comImagem: string, semImagem: string): [string, string, string] {
  return [label, src ? comImagem : semImagem, src ?? '']
}

/** Nome do utilizador a partir do id. */
function nomeDe(db: AppData, userId: string | null | undefined): string {
  if (!userId) return VAZIO
  return db.users.find((user) => user.id === userId)?.name ?? VAZIO
}

/** Data com a hora de início e, se houver, de fim. */
function dataEHora(date: string, end?: string): string {
  const start = formatTime(date)
  // Mostra o intervalo "10:00–12:00" quando há hora de fim.
  return `${formatDate(date)} · ${end ? `${start}–${end}` : start}`
}

/** Resumo de um evento criado ou editado. Eventos antigos sem `requiresValidation` contam como validação manual. */
export function resumoEvento(event: AcademicEvent): ResumoGravado {
  // As linhas seguem a ordem dos campos do formulário.
  return {
    // Copia o estado, para o texto ficar fixo no idioma em que o resumo foi criado.
    status: { ...EVENT_STATUS[event.status] },
    rows: linhas([
      [t('resumo.titulo'), texto(event.title)],
      [t('resumo.tipo'), texto(eventTypeLabel(event))],
      [t('resumo.organizador'), texto(event.organizer)],
      [t('resumo.data'), dataEHora(event.date, event.endTime)],
      [t('resumo.local'), texto(event.location)],
      [t('resumo.vagas'), numeroOu(event.capacity, t('resumo.semLimite'))],
      [t('resumo.inscricoesAte'), event.registrationDeadline ? formatDate(event.registrationDeadline) : VAZIO],
      [
        t('resumo.opcoes'),
        lista([
          event.certificate && t('resumo.certificado'),
          (event.requiresValidation ?? true) && t('resumo.validacaoManual'),
          event.reminder24h && t('resumo.lembrete24h'),
        ]),
      ],
      [t('resumo.imagemCapa'), texto(event.cover?.fileName)],
      longo(t('resumo.descricao'), event.description),
    ]),
  }
}

/** Texto dos encontros regulares do grupo. */
function encontros(group: Group): string {
  const meeting = group.meeting
  if (!meeting) return VAZIO
  // Usa o horário completo quando existe; senão, só a frequência.
  const when =
    horarioLabel({ frequency: meeting.frequency, weekday: String(meeting.weekday), time: meeting.time }) ??
    FREQUENCY_OPTIONS.find((option) => option.value === meeting.frequency)?.label
  return lista([when, meeting.online ? t('resumo.online') : meeting.location])
}

/** Resumo de um grupo criado ou editado. */
export function resumoGrupo(db: AppData, group: Group): ResumoGravado {
  return {
    status: groupStatus(group.status),
    rows: linhas([
      [t('resumo.nome'), texto(group.name)],
      [t('resumo.tipo'), texto(groupTypeLabel(group))],
      [t('resumo.responsavel'), nomeDe(db, group.managerId)],
      [t('resumo.tema'), texto(group.topic ?? group.course)],
      [t('resumo.acesso'), texto(groupAccessLabel(group))],
      [t('resumo.visibilidade'), group.visibility === 'convite' ? t('resumo.soConvite') : t('resumo.publico')],
      [t('resumo.encontros'), encontros(group)],
      [t('resumo.limiteMembros'), numeroOu(group.memberLimit, t('resumo.semLimite'))],
      [t('resumo.emailContacto'), texto(group.contactEmail)],
      [t('resumo.sede'), group.headquartersId ? texto(db.locations.find((item) => item.id === group.headquartersId)?.name) : t('resumo.semSede')],
      [t('resumo.etiquetas'), lista(group.tags?.map(interestLabel))],
      longo(t('resumo.descricao'), group.description),
      imagem(t('resumo.logo'), group.logo, t('resumo.comLogo'), t('resumo.semLogo')),
    ]),
  }
}

/** Resumo de uma conta: interesses no estudante; permissões e âmbito no staff. */
export function resumoUtilizador(db: AppData, user: User): ResumoGravado {
  // Linhas próprias do papel: dados académicos no estudante, permissões e âmbito no staff.
  const specific: ([string, string] | LinhaResumo)[] =
    user.role === 'estudante'
      ? [
          [t('resumo.curso'), texto(user.course)],
          [t('resumo.ano'), t('comum.ano', { year: user.year })],
          [t('resumo.internacional'), simNao(user.international)],
          [t('resumo.interesses'), lista(user.interests?.map(interestLabel))],
        ]
      : [
          [t('resumo.entidade'), texto(user.entity)],
          [t('resumo.cargo'), texto(user.position)],
          [t('resumo.permissoes'), lista((user.permissions ?? []).map((permission) => permissionLabel(permission)))],
          [t('resumo.ambito'), texto(user.scopeGroupId ? db.groups.find((group) => group.id === user.scopeGroupId)?.name : t('resumo.todaPlataforma'))],
        ]
  return {
    status: { ...USER_STATUS[user.status] },
    rows: linhas([
      [t('resumo.nome'), texto(user.name)],
      [t('resumo.email'), texto(user.email)],
      [t('resumo.perfil'), ROLE_LABELS[user.role]],
      ...specific,
      [t('resumo.acessoValido'), user.validUntil ? formatDate(user.validUntil) : t('resumo.semDataFim')],
    ]),
  }
}

/** Resumo do perfil do próprio utilizador depois de o guardar. */
export function resumoPerfil(user: User): ResumoGravado {
  const language = IDIOMAS.find((option) => option.value === user.language)?.label
  // Usa as preferências completadas com os valores por defeito (como o resto da app), para um perfil
  // sem preferências guardadas não parecer alterado depois da primeira gravação.
  const prefs = preferenciasDe(user)
  const notifications = lista([prefs.app && t('resumo.naApp'), prefs.email && t('resumo.porEmail')])
  const specific: ([string, string] | LinhaResumo)[] =
    user.role === 'estudante'
      ? [
          [t('resumo.curso'), texto(user.course)],
          [t('resumo.ano'), `${user.year}.º ano`],
          [t('resumo.internacional'), simNao(user.international)],
          [t('resumo.interesses'), lista(user.interests)],
        ]
      : [
          [t('resumo.cargo'), texto(user.position)],
          [t('resumo.entidade'), texto(user.entity)],
          [t('resumo.contacto'), texto(user.contact)],
          [t('resumo.linkedin'), texto(user.linkedin)],
          longo(t('resumo.bio'), user.bio),
          [t('resumo.perfilVisivel'), simNao(user.privacy?.visible ?? true)],
          [t('resumo.mostrarContacto'), simNao(user.privacy?.showContact ?? true)],
        ]
  return {
    rows: linhas([
      [t('resumo.nome'), texto(user.name)],
      [t('resumo.email'), texto(user.email)],
      ...specific,
      imagem(t('resumo.foto'), user.avatar, t('resumo.comFoto'), t('resumo.semFoto')),
      [t('resumo.idioma'), texto(language)],
      [t('resumo.notificacoes'), notifications],
    ]),
  }
}

/** Resumo de um local do mapa. */
export function resumoLocal(db: AppData, location: CampusLocation): ResumoGravado {
  const parent = location.parentId ? db.locations.find((item) => item.id === location.parentId)?.name : null
  // Prefere o horário estruturado (dias e horas); senão, o texto livre.
  const schedule =
    location.opens && location.closes
      ? lista([location.days?.map(dayLabel).join(', '), `${location.opens}–${location.closes}`])
      : texto(location.hours ? hoursLabel(location.hours) : location.hours)
  return {
    status: locationStatus(location.status ?? 'publicado'),
    rows: linhas([
      [t('resumo.nome'), texto(location.name)],
      [t('resumo.categoria'), texto(locationCategoryLabel(location.category))],
      [t('resumo.codigo'), texto(location.code)],
      [t('resumo.edificio'), texto(parent ?? (location.building ? buildingLabel(location.building) : location.building))],
      [t('resumo.piso'), texto(location.floor ? floorLabel(location.floor) : location.floor)],
      [t('resumo.capacidade'), numeroOu(location.capacity, VAZIO)],
      [t('resumo.horario'), schedule],
      [t('resumo.acessibilidade'), lista(location.amenities?.map(amenityLabel))],
      [t('resumo.visivelMapa'), simNao(location.visible ?? true)],
      [t('resumo.recebeEventos'), simNao(location.eventVenue)],
      longo(t('resumo.descricao'), location.description),
    ]),
  }
}

/** Resumo de uma oportunidade. */
export function resumoOportunidade(opportunity: Opportunity): ResumoGravado {
  return {
    status: { ...OPPORTUNITY_STATUS[opportunity.status] },
    rows: linhas([
      [t('resumo.titulo'), texto(opportunity.title)],
      [t('resumo.tipo'), texto(opportunityTypeLabel(opportunity))],
      [t('resumo.entidade'), texto(opportunity.entity)],
      [t('resumo.prazo'), opportunity.deadline ? formatDate(opportunity.deadline) : VAZIO],
      [t('resumo.duracao'), texto(opportunity.details.duration)],
      [t('resumo.local'), texto(opportunity.details.location)],
      [t('resumo.publicoAlvo'), lista(opportunity.audience?.map(audienceLabel))],
      [t('resumo.linkCandidatura'), texto(opportunity.applyUrl)],
      longo(t('resumo.resumo'), opportunity.summary),
    ]),
  }
}

/** Resumo de uma notificação enviada ou agendada. */
export function resumoNotificacao(broadcast: Broadcast): ResumoGravado {
  return {
    status: { ...BROADCAST_STATUS[broadcast.status] },
    rows: linhas([
      [t('resumo.titulo'), texto(broadcast.title)],
      [t('resumo.tipo'), texto(broadcastTypeLabel(broadcast))],
      [t('resumo.destinatarios'), `${texto(broadcastAudienceLabel(broadcast.audience))} (${numero(broadcast.recipients)})`],
      [t('resumo.canal'), texto(broadcastChannelLabel(broadcast))],
      [t('resumo.envio'), dataEHora(broadcast.sendAt)],
      longo(t('resumo.mensagem'), broadcast.message),
    ]),
  }
}

/** Compara dois resumos e devolve só as linhas que mudaram (incluindo o estado). */
export function alteracoes(before: ResumoGravado, after: ResumoGravado): Alteracao[] {
  const changes: Alteracao[] = []
  // O estado não é uma linha do resumo, por isso é comparado à parte.
  if (before.status && after.status && before.status.label !== after.status.label) {
    changes.push({ label: t('resumo.estado'), before: before.status.label, after: after.status.label })
  }
  // Compara pelo rótulo; uma linha que não existia conta como `—` antes.
  const previous = new Map(before.rows.map((row) => [row.label, row]))
  after.rows.forEach((row) => {
    const oldRow = previous.get(row.label)
    const old = oldRow?.value ?? VAZIO
    if (old !== row.value) {
      changes.push({ label: row.label, before: old, after: row.value })
    } else if (oldRow?.full !== undefined && row.full !== undefined && oldRow.full !== row.full) {
      // O texto cortado é igual mas a mudança está depois do corte: mostra o excerto onde os textos diferem.
      const from = primeiraDiferenca(oldRow.full, row.full)
      changes.push({ label: row.label, before: trecho(oldRow.full, from), after: trecho(row.full, from) })
    } else if (oldRow?.compare !== undefined && row.compare !== undefined && oldRow.compare !== row.compare) {
      // O texto é igual mas a imagem mudou (ex.: um logótipo trocado por outro): conta como substituída.
      changes.push({ label: row.label, before: old, after: t('resumo.substituido') })
    }
  })
  return changes
}
