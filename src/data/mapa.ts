import type { CampusLocation, LocationCategory, MapArea } from '../types'
import { normalizeText } from './agenda'
import { LOCATION_CATEGORY_LABELS } from './utils'
import { locationCategoryLabel } from '../i18n/labels'

/** Chips de filtro do mapa, um por categoria. */
export const LOCATION_FILTERS = (Object.keys(LOCATION_CATEGORY_LABELS) as LocationCategory[]).map((value) => ({
  value,
  // Getter: o rótulo segue o idioma atual.
  get label() {
    return locationCategoryLabel(value)
  },
}))

/** Todos os retângulos que formam o edifício: a área principal e as partes extra (`shape`). */
export function pegadaDoLocal(location: CampusLocation): MapArea[] {
  return [location.area, ...(location.shape ?? [])]
}

/** Valida a categoria lida do URL. */
export function isLocationCategory(value: string | null): value is LocationCategory {
  return LOCATION_FILTERS.some((item) => item.value === value)
}

/** Filtra os locais por categoria e por pesquisa no nome, categoria, edifício e informações. */
export function filtrarLocais(
  locations: CampusLocation[],
  category: LocationCategory | null,
  query: string,
): CampusLocation[] {
  // Cada palavra da pesquisa tem de aparecer no nome, categoria, edifício ou informações.
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return locations.filter((location) => {
    // Sem categoria escolhida, mostram-se todas.
    if (category && location.category !== category) return false
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [location.name, location.categoryLabel, location.building, ...(location.info ?? [])].filter(Boolean).join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}
