import { PLANTAS_ESTIG } from '../components/map/plantasEstig'
import type { PisoPlanta, SalaPlanta, TipoSala } from '../components/map/plantasEstig'
import type { CampusLocation } from '../types'
import { normalizeText } from './agenda'
import { t } from '../i18n/translate'
import type { MessageKey } from '../i18n/translate'

/** Piso mostrado quando se abre a planta: o da entrada principal. */
export const PISO_INICIAL = 'piso-1'

/** Nome de cada tipo de divisão, para a legenda e o detalhe da sala. */
export const TIPO_SALA_LABELS = {
  // Getters: cada nome é lido no idioma atual.
  get sala() {
    return t('tipoSala.sala')
  },
  get anfiteatro() {
    return t('tipoSala.anfiteatro')
  },
  get wc() {
    return t('tipoSala.wc')
  },
  get incubadora() {
    return t('tipoSala.incubadora')
  },
  get nucleo() {
    return t('tipoSala.nucleo')
  },
} satisfies Record<TipoSala, string>

/** Nomes em português, para a pesquisa encontrar as salas nos dois idiomas. */
const TIPO_SALA_PT: Record<TipoSala, string> = {
  sala: 'Sala',
  anfiteatro: 'Anfiteatro',
  wc: 'Casa de banho',
  incubadora: 'Incubadora de empresas',
  nucleo: 'Núcleo de estudantes',
}

/** Descrição de cada piso da planta, por id do piso. */
const DESCRICAO_PISO: Record<string, MessageKey> = {
  'piso-menos-1': 'plantaPiso.piso-menos-1',
  'piso-1': 'plantaPiso.piso-1',
  'piso-2': 'plantaPiso.piso-2',
}

/** Descrição do piso no idioma atual (a da planta, se não houver tradução). */
export function descricaoDoPiso(piso: PisoPlanta): string {
  const key = DESCRICAO_PISO[piso.id]
  return key ? t(key) : piso.descricao
}

/** Sala encontrada, com o piso onde está. */
export type SalaNoPiso = { piso: PisoPlanta; sala: SalaPlanta }

/** Pisos com planta de um edifício (por agora só a ESTiG tem). */
export function pisosDoEdificio(planId: string | undefined): PisoPlanta[] {
  return planId === 'estig' ? PLANTAS_ESTIG : []
}

/** Nome da divisão por extenso, ex.: "Sala 105", "Incubadora 3", "Anfiteatro". */
export function nomeDaSala(sala: SalaPlanta): string {
  if (sala.tipo === 'sala') return t('sala.numero', { number: sala.numero })
  if (sala.tipo === 'incubadora') return t('tipoSala.incubadoraN', { number: sala.numero.replace('Inc. ', '') })
  if (sala.tipo === 'nucleo') return t('tipoSala.nucleoN', { number: sala.numero.replace('Núc. ', '') })
  // Anfiteatros têm só o nome; as casas de banho trazem "WC" e o número.
  if (sala.tipo === 'anfiteatro') return t('tipoSala.anfiteatro')
  return sala.numero
}

/** Procura uma divisão pelo id em todos os pisos. */
export function encontrarSala(pisos: PisoPlanta[], id: string | null): SalaNoPiso | null {
  if (!id) return null
  for (const piso of pisos) {
    const sala = piso.salas.find((item) => item.id === id)
    if (sala) return { piso, sala }
  }
  return null
}

/** Locais do mapa ligados a uma divisão da planta (ex.: "Lab. Informática 1" na sala 105), por id da divisão. */
export function locaisPorSala(locations: CampusLocation[]): Map<string, CampusLocation> {
  const linked = new Map<string, CampusLocation>()
  for (const location of locations) {
    if (location.planRoom) linked.set(location.planRoom, location)
  }
  return linked
}

/**
 * Procura divisões em todos os pisos pelo número ("105"), pelo nome ("sala 105", "incubadora") ou pelo nome do
 * local ligado ("informática"). Os números com "/" (ex.: "20/21") encontram-se por qualquer das partes.
 */
export function procurarSalas(pisos: PisoPlanta[], query: string, linked: Map<string, CampusLocation>): SalaNoPiso[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  const found: SalaNoPiso[] = []
  for (const piso of pisos) {
    for (const sala of piso.salas) {
      const location = linked.get(sala.id)
      const haystack = normalizeText(
        [sala.numero, nomeDaSala(sala), TIPO_SALA_LABELS[sala.tipo], TIPO_SALA_PT[sala.tipo], location?.name ?? '', piso.nome].join(' '),
      )
      // Um número sozinho tem de corresponder a uma parte inteira do número da sala (ex.: "10" não encontra "105").
      const matches = terms.every((term) =>
        /^\d+$/.test(term) ? sala.numero.split(/[^0-9]+/).includes(term) : haystack.includes(term),
      )
      if (matches) found.push({ piso, sala })
    }
  }
  return found
}
