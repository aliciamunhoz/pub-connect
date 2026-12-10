import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { LOCATION_FILTERS } from '../../data/mapa'
import type { CampusLocation, CampusMap } from '../../types'
import CampusGrounds from './CampusGrounds'
import MapFootprint from './MapFootprint'
import { CATEGORY_ICONS } from './cenario'
import './CampusMapView.css'

/** `matches` são os locais que passam no filtro; os restantes ficam esbatidos. */
export type CampusMapViewProps = {
  map: CampusMap
  locations: CampusLocation[]
  matches: Set<string>
  selectedId: string | null
  showRoute: boolean
  onSelect: (id: string) => void
}

/** Níveis de zoom dos botões + e −. */
const ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2]

/** Marcador de um edifício: círculo com o ícone da categoria, maior quando está selecionado. */
function MapBadge({ location, x, y, selected }: { location: CampusLocation; x: number; y: number; selected: boolean }) {
  const Icon = CATEGORY_ICONS[location.category]
  const radius = selected ? 20 : 15
  const icon = selected ? 20 : 16
  return (
    <g className="campus-map__badge">
      <circle cx={x} cy={y} r={radius} />
      <Icon x={x - icon / 2} y={y - icon / 2} width={icon} height={icon} strokeWidth={2} aria-hidden="true" />
    </g>
  )
}

/** Planta do campus em SVG: ruas e jardins de fundo, edifícios coloridos por categoria, zoom, legenda e percurso até ao local escolhido. */
function CampusMapView({ map, locations, matches, selectedId, showRoute, onSelect }: CampusMapViewProps) {
  const [zoomIndex, setZoomIndex] = useState(0)
  // O zoom alarga o SVG; o contentor tem scroll para navegar.
  const zoom = ZOOM_STEPS[zoomIndex]
  // As posições estão em percentagem; estas funções convertem-nas para coordenadas do SVG.
  const px = (value: number) => (value / 100) * map.width
  const py = (value: number) => (value / 100) * map.height
  const selected = locations.find((item) => item.id === selectedId)
  // Posição do marcador de cada local: em edifícios baixos com nome comprido (ex.: ESTiG), afasta-o para a direita do nome.
  const markerAt = (location: CampusLocation) => {
    const x = px(location.x)
    const y = py(location.y)
    if (location.parentId) return { x, y }
    const labelTop = py(location.area.y)
    const labelEnd = px(location.area.x) + 10 + location.name.length * 6.6
    const overlaps = y - 20 < labelTop + 30 && x - 20 < labelEnd
    return overlaps ? { x: labelEnd + 24, y } : { x, y }
  }
  const target = selected ? markerAt(selected) : null
  const here = { x: px(map.youAreHere.x), y: py(map.youAreHere.y) }
  // Edifícios primeiro e salas depois, para as salas ficarem por cima no desenho.
  const areas = locations.filter((item) => !item.parentId)
  const rooms = locations.filter((item) => item.parentId)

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
          aria-label="Mapa interativo do campus"
        >
          <CampusGrounds px={px} py={py} />
          {[...areas, ...rooms].map((location) => {
            const isSelected = location.id === selectedId
            const dimmed = !matches.has(location.id)
            const isRoom = !!location.parentId
            const classes = [
              'campus-map__place',
              `campus-map__place--${location.category}`,
              isRoom ? 'campus-map__place--room' : null,
              isSelected ? 'campus-map__place--selected' : null,
              dimmed ? 'campus-map__place--dimmed' : null,
            ]
              .filter(Boolean)
              .join(' ')
            // Largura aproximada da etiqueta com o nome, a partir do número de letras.
            const pillWidth = location.name.length * 7 + 24
            return (
              <g
                key={location.id}
                className={classes}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={location.name}
                onClick={() => onSelect(location.id)}
                onKeyDown={(event) => handleKey(event, location.id)}
              >
                {isRoom ? (
                  <>
                    <circle className="campus-map__hit" cx={px(location.x)} cy={py(location.y)} r={12} />
                    {isSelected && (
                      <g className="campus-map__pill">
                        <rect
                          x={px(location.x) - pillWidth / 2}
                          y={py(location.y) - 44}
                          width={pillWidth}
                          height={26}
                          rx={13}
                        />
                        <text x={px(location.x)} y={py(location.y) - 27} textAnchor="middle">
                          {location.name}
                        </text>
                      </g>
                    )}
                  </>
                ) : (
                  <MapFootprint location={location} px={px} py={py} />
                )}
                {isRoom ? (
                  <circle className="campus-map__dot" cx={px(location.x)} cy={py(location.y)} r={isSelected ? 8 : 5} />
                ) : (
                  <MapBadge location={location} {...markerAt(location)} selected={isSelected} />
                )}
              </g>
            )
          })}

          {showRoute && target && (
            <line className="campus-map__route" x1={here.x} y1={here.y} x2={target.x} y2={target.y} />
          )}

          <g className="campus-map__here" aria-hidden="true">
            <circle cx={here.x} cy={here.y} r={7} />
            <text x={here.x + 24} y={here.y + 4}>
              Estás aqui
            </text>
          </g>
        </svg>
      </div>

      <div className="campus-map__zoom" role="group" aria-label="Zoom do mapa">
        <button
          type="button"
          aria-label="Aproximar"
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          onClick={() => setZoomIndex((value) => Math.min(ZOOM_STEPS.length - 1, value + 1))}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Afastar"
          disabled={zoomIndex === 0}
          onClick={() => setZoomIndex((value) => Math.max(0, value - 1))}
        >
          −
        </button>
      </div>

      {/* Legenda: cor e ícone de cada tipo de local, mais os marcadores do mapa. */}
      <ul className="campus-map__legend" aria-label="Legenda do mapa">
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
        <li className="campus-map__legend-item">
          <span className="campus-map__legend-here" aria-hidden="true" />
          Estás aqui
        </li>
        {showRoute && (
          <li className="campus-map__legend-item">
            <span className="campus-map__legend-route" aria-hidden="true" />
            Percurso
          </li>
        )}
      </ul>
    </div>
  )
}

export default CampusMapView
