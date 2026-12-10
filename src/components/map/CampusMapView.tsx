import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { CampusLocation, CampusMap } from '../../types'
import MapFootprint from './MapFootprint'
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

/** Mapa do campus em SVG, com zoom, edifícios, pontos dos locais e caminho até ao local escolhido. */
function CampusMapView({ map, locations, matches, selectedId, showRoute, onSelect }: CampusMapViewProps) {
  const [zoomIndex, setZoomIndex] = useState(0)
  // O zoom alarga o SVG; o contentor tem scroll para navegar.
  const zoom = ZOOM_STEPS[zoomIndex]
  // As posições estão em percentagem; estas funções convertem-nas para coordenadas do SVG.
  const px = (value: number) => (value / 100) * map.width
  const py = (value: number) => (value / 100) * map.height
  const selected = locations.find((item) => item.id === selectedId)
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
          {[...areas, ...rooms].map((location) => {
            const isSelected = location.id === selectedId
            const dimmed = !matches.has(location.id)
            const isRoom = !!location.parentId
            const classes = [
              'campus-map__place',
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
                <circle
                  className="campus-map__dot"
                  cx={px(location.x)}
                  cy={py(location.y)}
                  r={isSelected ? (isRoom ? 8 : 11) : isRoom ? 4 : 6}
                />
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
