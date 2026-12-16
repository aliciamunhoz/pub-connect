import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useLanguage } from '../../context/useLanguage'
import { LOCATION_FILTERS } from '../../data/mapa'
import type { CampusLocation, CampusMap } from '../../types'
import CampusGrounds from './CampusGrounds'
import MapFootprint from './MapFootprint'
import { CATEGORY_ICONS } from './cenario'
import './CampusMapView.css'

/**
 * `matches` são os locais que passam no filtro; os edifícios sem nenhum local nessa lista ficam esbatidos.
 * `selectedId` pode ser um edifício ou uma sala (nesse caso destaca-se o edifício da sala).
 */
export type CampusMapViewProps = {
  map: CampusMap
  locations: CampusLocation[]
  matches: Set<string>
  selectedId: string | null
  onSelect: (id: string) => void
}

/** Níveis de zoom dos botões + e −. */
const ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2]

/** Mapa do campus em SVG: o terreno real à volta, os edifícios clicáveis com etiqueta, zoom e legenda. */
function CampusMapView({ map, locations, matches, selectedId, onSelect }: CampusMapViewProps) {
  const [zoomIndex, setZoomIndex] = useState(0)
  const { t } = useLanguage()
  // O zoom alarga o SVG; o contentor tem scroll para navegar.
  const zoom = ZOOM_STEPS[zoomIndex]
  // As posições estão em percentagem; estas funções convertem-nas para coordenadas do SVG.
  const px = (value: number) => (value / 100) * map.width
  const py = (value: number) => (value / 100) * map.height
  // Só os edifícios aparecem no mapa; as salas ficam na lista e na planta do edifício.
  const buildings = locations.filter((item) => !item.parentId)
  const selected = locations.find((item) => item.id === selectedId)
  const highlighted = selected?.parentId ?? selected?.id ?? null
  // Um edifício conta como encontrado se ele ou alguma das suas salas passar no filtro.
  const isMatch = (building: CampusLocation) =>
    matches.has(building.id) || locations.some((item) => item.parentId === building.id && matches.has(item.id))
  // O edifício selecionado é desenhado por último, para a etiqueta ficar por cima das outras.
  const ordered = [...buildings.filter((item) => item.id !== highlighted), ...buildings.filter((item) => item.id === highlighted)]

  const handleKey = (event: KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(id)
    }
  }

  return (
    <div className="campus-map">
      <div className="campus-map__viewport">
        <svg
          className="campus-map__svg"
          viewBox={`0 0 ${map.width} ${map.height}`}
          style={{ width: `${zoom * 100}%` }}
          role="group"
          aria-label={t('mapa.interativo')}
        >
          <CampusGrounds width={map.width} height={map.height} />
          {ordered.map((location) => {
            const isSelected = location.id === highlighted
            const classes = [
              'campus-map__place',
              `campus-map__place--${location.category}`,
              isSelected ? 'campus-map__place--selected' : null,
              isMatch(location) ? null : 'campus-map__place--dimmed',
            ]
              .filter(Boolean)
              .join(' ')
            return (
              <g
                key={location.id}
                className={classes}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={location.planId ? t('mapa.verSalas', { name: location.name }) : location.name}
                onClick={() => onSelect(location.id)}
                onKeyDown={(event) => handleKey(event, location.id)}
              >
                <MapFootprint location={location} px={px} py={py} />
              </g>
            )
          })}
        </svg>
      </div>

      <div className="campus-map__zoom" role="group" aria-label={t('mapa.zoom')}>
        <button
          type="button"
          aria-label={t('planta.aproximar')}
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          onClick={() => setZoomIndex((value) => Math.min(ZOOM_STEPS.length - 1, value + 1))}
        >
          +
        </button>
        <button
          type="button"
          aria-label={t('planta.afastar')}
          disabled={zoomIndex === 0}
          onClick={() => setZoomIndex((value) => Math.max(0, value - 1))}
        >
          −
        </button>
      </div>

      {/* Legenda: cor e ícone de cada tipo de local. */}
      <ul className="campus-map__legend" aria-label={t('mapa.legenda')}>
        {LOCATION_FILTERS.map(({ value, label }) => {
          const Icon = CATEGORY_ICONS[value]
          return (
            <li key={value} className={`campus-map__legend-item campus-map__place--${value}`}>
              <span className="campus-map__legend-swatch" aria-hidden="true">
                <Icon size={12} strokeWidth={2.25} />
              </span>
              {label}
            </li>
          )
        })}
        <li className="campus-map__legend-item campus-map__legend-note">{t('mapa.cliqueEstig')}</li>
      </ul>
    </div>
  )
}

export default CampusMapView
