import type { AppData, CampusLocation, LocationCategory } from '../types'
import { joinMeta } from '../utils/format'
import { localComCodigo } from './admin'
import type { NovoLocal } from './admin'
import { normalizeText } from './agenda'

/** Opções do select de tipo de local. */
export const TIPOS_LOCAL: { value: LocationCategory; label: string }[] = [
  { value: 'edificios', label: 'Edifício' },
  { value: 'salas', label: 'Sala de aula / laboratório' },
  { value: 'bibliotecas', label: 'Biblioteca' },
  { value: 'servicos', label: 'Serviço académico' },
  { value: 'cantinas', label: 'Cantina' },
  { value: 'estudo', label: 'Espaço de estudo' },
]

/** Rótulo curto de cada tipo, usado nas listas. */
export const TIPO_CURTO: Record<LocationCategory, string> = {
  edificios: 'Edifício',
  salas: 'Sala / laboratório',
  bibliotecas: 'Biblioteca',
  servicos: 'Serviço académico',
  cantinas: 'Cantina',
  estudo: 'Espaço de estudo',
}

/** Opções de piso. */
export const PISOS = ['Piso 0', '1.º piso', '2.º piso', '3.º piso'].map((value) => ({ value, label: value }))

/** Dias da semana, pela ordem do horário de funcionamento. */
export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

/** Opções de acessibilidade e equipamentos do local. */
export const ACESSIBILIDADE = ['Acesso a cadeira de rodas', 'Elevador', 'Wi-Fi eduroam', 'Tomadas']

/** Opção que marca o local como acessível no mapa. */
const ACESSIVEL = 'Acesso a cadeira de rodas'

/** Locais publicados e visíveis no mapa dos utilizadores. */
export function locaisVisiveis(db: AppData): CampusLocation[] {
  return db.locations.filter((item) => item.status !== 'rascunho' && item.visible !== false)
}

/** Todos os locais para o administrador: rascunhos primeiro, depois por nome. */
export function locaisDoAdmin(db: AppData): CampusLocation[] {
  return [...db.locations].sort((a, b) => {
    if ((a.status === 'rascunho') !== (b.status === 'rascunho')) return a.status === 'rascunho' ? -1 : 1
    return a.name.localeCompare(b.name, 'pt')
  })
}

/** Edifícios publicados, que podem conter salas. */
export function edificios(db: AppData): CampusLocation[] {
  return db.locations
    .filter((item) => !item.parentId && item.status !== 'rascunho')
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
}

/** Nome sem a descrição depois de ` · ` (ex.: "ESTiG"). */
export function nomeCurto(location: CampusLocation): string {
  return location.name.split(' · ')[0]
}

/** Salas e espaços dentro de um edifício, ordenados pelo código. */
export function salasDoEdificio(db: AppData, parentId: string): CampusLocation[] {
  return db.locations
    .filter((item) => item.parentId === parentId)
    .sort((a, b) => (a.code ?? a.name).localeCompare(b.code ?? b.name, 'pt'))
}

/** Nome de uma sala com o código à frente, ex.: "B1.02 · Laboratório". */
export function nomeNoEdificio(room: CampusLocation): string {
  if (!room.code) return room.name
  const name = room.name.replace(room.code, '').trim() || room.name
  return `${room.code} · ${name}`
}

/** Entradas sugeridas para um local, conforme o edifício onde está. */
export function entradas(parent: CampusLocation | undefined): { value: string; label: string }[] {
  if (!parent) return [{ value: 'Entrada principal do campus', label: 'Entrada principal do campus' }]
  const name = nomeCurto(parent)
  return [`Porta norte do ${name}`, `Porta sul do ${name}`, `Entrada principal do ${name}`].map((value) => ({
    value,
    label: value,
  }))
}

/** Coordenadas GPS aproximadas a partir da posição no mapa (só para mostrar). */
export function coordenadas(x: number, y: number): { latitude: string; longitude: string } {
  // Calibrado pela barra de escala do mapa (100 m = 152 px): 1% da largura ≈ 6,9 m e 1% da altura ≈ 7,4 m.
  return { latitude: (41.8015 - y * 0.0000666).toFixed(4), longitude: (-6.7691 + x * 0.0000826).toFixed(4) }
}

/** Resume os dias de abertura, ex.: "Seg–Sex", "Seg, Qua" ou "Todos os dias". */
export function resumoDias(days: string[]): string {
  const sorted = DIAS.filter((day) => days.includes(day))
  if (sorted.length === 0) return ''
  if (sorted.length === DIAS.length) return 'Todos os dias'
  const first = DIAS.indexOf(sorted[0])
  const contiguous = sorted.every((day, index) => DIAS.indexOf(day) === first + index)
  if (contiguous && sorted.length > 2) return `${sorted[0]}–${sorted[sorted.length - 1]}`
  return sorted.join(', ')
}

/** Filtra a lista do administrador por tipo e por pesquisa. */
export function filtrarLocaisAdmin(
  locations: CampusLocation[],
  category: LocationCategory | null,
  query: string,
): CampusLocation[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return locations.filter((location) => {
    if (category && location.category !== category) return false
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [location.name, location.categoryLabel, location.building, location.code, ...(location.info ?? [])]
        .filter(Boolean)
        .join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}

/** Linha secundária de um local na lista. */
export function metaDoLocal(location: CampusLocation): string {
  return joinMeta(TIPO_CURTO[location.category], location.building ?? location.hours)
}

/** Formulário de local do mapa. */
export type LocalForm = {
  name: string
  category: LocationCategory | ''
  parentId: string
  floor: string
  code: string
  description: string
  x: number | null
  y: number | null
  entrance: string
  capacity: string
  opens: string
  closes: string
  days: string[]
  amenities: string[]
  contact: string
  photo: string
  visible: boolean
  eventVenue: boolean
  studySuggestion: boolean
}

/** Campos validados no formulário. */
export type CampoLocal = 'name' | 'category' | 'parentId' | 'floor' | 'code' | 'position' | 'capacity' | 'closes' | 'contact'

/** Mensagem de erro por campo. */
export type ErrosLocal = Partial<Record<CampoLocal, string>>

/** Ordem dos campos, usada para mostrar o primeiro erro. */
export const CAMPOS_LOCAL: CampoLocal[] = ['name', 'category', 'parentId', 'floor', 'code', 'position', 'capacity', 'closes', 'contact']

/** Formulário vazio para um novo local. */
export function formularioLocalVazio(): LocalForm {
  return {
    name: '',
    category: '',
    parentId: '',
    floor: '',
    code: '',
    description: '',
    x: null,
    y: null,
    entrance: '',
    capacity: '',
    opens: '',
    closes: '',
    days: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'],
    amenities: [],
    contact: '',
    photo: '',
    visible: true,
    eventVenue: true,
    studySuggestion: false,
  }
}

/** Todos os tipos exceto edifícios ficam dentro de um edifício. */
export function precisaDeEdificio(form: LocalForm): boolean {
  return form.category !== '' && form.category !== 'edificios'
}

/** Preenche o formulário a partir de um local existente. */
export function formularioDoLocal(location: CampusLocation): LocalForm {
  return {
    name: location.name,
    category: location.category,
    parentId: location.parentId ?? '',
    floor: location.floor ?? '',
    code: location.code ?? '',
    description: location.description ?? '',
    x: location.x,
    y: location.y,
    entrance: location.entrance ?? '',
    capacity: location.capacity ? String(location.capacity) : '',
    opens: location.opens ?? '',
    closes: location.closes ?? '',
    days: location.days ?? [],
    amenities: location.amenities ?? [],
    contact: location.contact ?? '',
    photo: location.photo ?? '',
    visible: location.visible ?? true,
    eventVenue: location.eventVenue ?? false,
    studySuggestion: location.studySuggestion ?? false,
  }
}

/** Indica se o código já está a ser usado por outro local. */
export function estadoDoCodigo(
  db: AppData,
  form: LocalForm,
  ignoreId?: string,
): { taken: CampusLocation | undefined; available: boolean } {
  const taken = localComCodigo(db, form.code, ignoreId)
  return { taken, available: !!form.code.trim() && !taken }
}

/** Valida o formulário: nome, tipo, edifício, código único, posição, capacidade, horário e contacto. */
export function validarLocal(db: AppData, form: LocalForm, rascunho = false, ignoreId?: string): ErrosLocal {
  const errors: ErrosLocal = {}
  const name = form.name.trim()
  if (!name) errors.name = 'Erro: indica o nome do local'
  else if (db.locations.some((item) => item.id !== ignoreId && normalizeText(item.name) === normalizeText(name))) {
    errors.name = 'Erro: já existe um local com este nome'
  }
  if (!form.category) errors.category = 'Erro: escolhe o tipo de local'
  const { taken } = estadoDoCodigo(db, form, ignoreId)
  if (taken) errors.code = `Erro: já existe um local com este código (${taken.name})`
  if (rascunho) return errors

  if (precisaDeEdificio(form)) {
    if (!form.parentId) errors.parentId = 'Erro: escolhe o edifício'
    if (!form.floor) errors.floor = 'Erro: escolhe o piso'
    if (!form.code.trim()) errors.code = 'Erro: indica o código da sala'
  }
  if (form.x === null || form.y === null) errors.position = 'Erro: marca a posição no mapa'
  const capacity = form.capacity.trim()
  if (capacity && !/^\d+$/.test(capacity)) errors.capacity = 'Erro: indica um número de pessoas'
  if (form.opens && form.closes && form.closes <= form.opens) errors.closes = 'Erro: a hora de fecho tem de ser depois da abertura'
  const contact = form.contact.trim()
  if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) errors.contact = 'Erro: indica um email válido'
  return errors
}

/** Linha da lista de verificação do formulário. */
export type ItemChecklist = { label: string; done: boolean }

/** Lista de verificação mostrada ao lado do formulário. */
export function checklist(db: AppData, form: LocalForm, ignoreId?: string): ItemChecklist[] {
  const { available, taken } = estadoDoCodigo(db, form, ignoreId)
  return [
    { label: 'Nome e tipo', done: !!form.name.trim() && !!form.category },
    { label: 'Código único', done: precisaDeEdificio(form) ? available : !taken },
    { label: 'Posição no mapa', done: form.x !== null && form.y !== null },
    { label: 'Horário', done: !!form.opens && !!form.closes && form.days.length > 0 },
    { label: 'Fotografia', done: !!form.photo },
  ]
}

/** Textos do local mostrados na pré-visualização e no mapa. */
export type LinhasLocal = { building: string | null; hours: string | null; capacity: string | null; info: string[] }

/** Calcula os textos do local (edifício, horário, capacidade e informações) a partir do formulário. */
export function linhasDoLocal(db: AppData, form: LocalForm): LinhasLocal {
  const parent = db.locations.find((item) => item.id === form.parentId)
  const building = precisaDeEdificio(form)
    ? joinMeta(parent ? nomeCurto(parent) : null, form.floor, form.code.trim()) || null
    : null
  const time = form.opens && form.closes ? `${form.opens} – ${form.closes}` : ''
  const hours = joinMeta(resumoDias(form.days), time) || null
  const capacity = form.capacity.trim()
  const people = capacity ? `${capacity} lugares` : null
  const others = form.amenities.filter((item) => item !== ACESSIVEL)
  const capacityLine = joinMeta(people, form.amenities.includes(ACESSIVEL) ? 'acessível' : null) || null
  const info = [
    form.description.trim(),
    capacityLine ?? '',
    others.join(' · '),
    form.entrance ? `Entrada: ${form.entrance}` : '',
  ].filter(Boolean)
  return { building, hours, capacity: capacityLine, info }
}

/** Converte o formulário nos dados esperados por `adicionarLocal`/`editarLocal`. */
export function paraNovoLocal(db: AppData, form: LocalForm, rascunho: boolean): NovoLocal {
  if (!form.category) throw new Error('Escolhe o tipo de local.')
  const parent = db.locations.find((item) => item.id === form.parentId)
  const fallback = parent ?? null
  const x = form.x ?? (fallback ? fallback.x : 50)
  const y = form.y ?? (fallback ? fallback.y : 50)
  const { building, hours, info } = linhasDoLocal(db, form)
  const capacity = form.capacity.trim()
  return {
    name: form.name,
    category: form.category,
    x,
    y,
    building: building ?? undefined,
    hours: hours ?? undefined,
    info,
    parentId: precisaDeEdificio(form) && parent ? parent.id : null,
    code: form.code,
    floor: form.floor || undefined,
    description: form.description,
    capacity: capacity ? Number(capacity) : null,
    days: form.days,
    opens: form.opens || undefined,
    closes: form.closes || undefined,
    amenities: form.amenities,
    entrance: form.entrance || undefined,
    contact: form.contact,
    photo: form.photo || undefined,
    visible: form.visible,
    eventVenue: form.eventVenue,
    studySuggestion: form.studySuggestion,
    rascunho,
  }
}

/** Mantém o ponto dentro do mapa e, numa sala, dentro do retângulo do edifício. */
export function posicaoDentro(parent: CampusLocation | undefined, x: number, y: number): { x: number; y: number } {
  // Limita o valor e arredonda a uma casa decimal.
  const clamp = (value: number, min: number, max: number) => Math.round(Math.min(Math.max(value, min), max) * 10) / 10
  if (!parent) return { x: clamp(x, 0, 100), y: clamp(y, 0, 100) }
  const { area } = parent
  return {
    // Uma sala fica dentro do edifício, com 1% de margem para o ponto não ficar na parede.
    x: clamp(x, area.x + 1, area.x + area.width - 1),
    y: clamp(y, area.y + 1, area.y + area.height - 1),
  }
}
