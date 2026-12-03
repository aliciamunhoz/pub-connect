import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { CampusLocation, CampusMap } from '../../types'
import './CampusMapView.css'

export type CampusMapViewProps = {
  map: CampusMap
  locations: CampusLocation[]
  matches: Set<string>
  selectedId: string | null
  showRoute: boolean
  onSelect: (id: string) => void
}

const ZOOM_STEPS = [1, 1.25, 1.5, 1.75, 2]

function CampusMapView({ map, locations, matches, selectedId, showRoute, onSelect }: CampusMapViewProps) {
  const [zoomIndex, setZoomIndex] = useState(0)
  const zoom = ZOOM_STEPS[zoomIndex]
  const px = (value: number) => (value / 100) * map.width
  const py = (value: number) => (value / 100) * map.height
  const selected = locations.find((item) => item.id === selectedId)
  const here = { x: px(map.youAreHere.x), y: py(map.youAreHere.y) }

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
          {locations.map((location) => {
            const isSelected = location.id === selectedId
            const dimmed = !matches.has(location.id)
            const classes = [
              'campus-map__place',
              isSelected ? 'campus-map__place--selected' : null,
              dimmed ? 'campus-map__place--dimmed' : null,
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
                aria-label={location.name}
                onClick={() => onSelect(location.id)}
                onKeyDown={(event) => handleKey(event, location.id)}
              >
                <rect
                  className="campus-map__area"
                  x={px(location.area.x)}
                  y={py(location.area.y)}
                  width={px(location.area.width)}
                  height={py(location.area.height)}
                  rx={6}
                />
                <text className="campus-map__label" x={px(location.area.x) + 10} y={py(location.area.y) + 22}>
                  {location.name}
                </text>
                <circle className="campus-map__dot" cx={px(location.x)} cy={py(location.y)} r={isSelected ? 11 : 6} />
              </g>
            )
          })}

          {showRoute && selected && (
            <line
              className="campus-map__route"
              x1={here.x}
              y1={here.y}
              x2={px(selected.x)}
              y2={py(selected.y)}
            />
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

      <p className="campus-map__legend">
        Legenda: ponto pequeno = local · ponto grande = selecionado · círculo = estás aqui
        {showRoute && ' · tracejado = percurso'}
      </p>
    </div>
  )
}

export default CampusMapView
