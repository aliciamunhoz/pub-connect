import type { CampusLocation, LocationCategory } from '../types'
import { normalizeText } from './agenda'
import { LOCATION_CATEGORY_LABELS } from './utils'

export const LOCATION_FILTERS = (Object.keys(LOCATION_CATEGORY_LABELS) as LocationCategory[]).map((value) => ({
  value,
  label: LOCATION_CATEGORY_LABELS[value],
}))

export function isLocationCategory(value: string | null): value is LocationCategory {
  return LOCATION_FILTERS.some((item) => item.value === value)
}

export function filtrarLocais(
  locations: CampusLocation[],
  category: LocationCategory | null,
  query: string,
): CampusLocation[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean)
  return locations.filter((location) => {
    if (category && location.category !== category) return false
    if (terms.length === 0) return true
    const haystack = normalizeText(
      [location.name, location.categoryLabel, location.building, ...(location.info ?? [])].filter(Boolean).join(' '),
    )
    return terms.every((term) => haystack.includes(term))
  })
}
