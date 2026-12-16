import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { CampusLocation, CampusMap } from '../../types'
import { useLanguage } from '../../context/useLanguage'
import CampusGrounds from './CampusGrounds'
import MapFootprint from './MapFootprint'
import './CampusMapView.css'
import './LocationPicker.css'

/** Props do seletor de posição. Com `parentId`, o ponto fica limitado ao edifício. */
export type LocationPickerProps = {
  id: string
  map: CampusMap
  areas: CampusLocation[]
  parentId: string
  label: string
  x: number | null
  y: number | null
  invalid?: boolean
  describedBy?: string
  onChange: (x: number, y: number) => void
}

/** Escolha da posição de um local clicando no mapa ou com as setas do teclado. */
function LocationPicker({ id, map, areas, parentId, label, x, y, invalid, describedBy, onChange }: LocationPickerProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const { t } = useLanguage()
  const [dragging, setDragging] = useState(false)
  const px = (value: number) => (value / 100) * map.width
  const py = (value: number) => (value / 100) * map.height

  const toPercent = (event: PointerEvent<SVGSVGElement>) => {
    // Converte a posição do rato em percentagem do mapa, seja qual for o tamanho do ecrã.
    const box = svgRef.current?.getBoundingClientRect()
    if (!box) return null
    return {
      x: ((event.clientX - box.left) / box.width) * 100,
      y: ((event.clientY - box.top) / box.height) * 100,
    }
  }

  const place = (event: PointerEvent<SVGSVGElement>) => {
    const point = toPercent(event)
    if (point) onChange(point.x, point.y)
  }

  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    // Setas movem 1%; com Shift movem 5%.
    const step = event.shiftKey ? 5 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    // Sem ponto escolhido, começa no centro do mapa.
    onChange((x ?? 50) + move[0], (y ?? 50) + move[1])
  }

  const hasPoint = x !== null && y !== null
  const pillWidth = Math.max(label.length * 7 + 28, 60)

  return (
    <div className={`campus-map location-picker${invalid ? ' location-picker--invalid' : ''}`}>
      <svg
        ref={svgRef}
        className="campus-map__svg location-picker__svg"
        viewBox={`0 0 ${map.width} ${map.height}`}
        aria-hidden="true"
        onPointerDown={(event) => {
          setDragging(true)
          event.currentTarget.setPointerCapture(event.pointerId)
          place(event)
        }}
        onPointerMove={(event) => dragging && place(event)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <CampusGrounds width={map.width} height={map.height} />
        {areas.map((area) => {
          const active = area.id === parentId
          return (
            <g key={area.id} className={`campus-map__place campus-map__place--${area.category}${active ? ' campus-map__place--selected' : ''}`}>
              <MapFootprint location={area} px={px} py={py} />
            </g>
          )
        })}
        {hasPoint && (
          <g className="location-picker__marker">
            <rect
              x={px(x) - pillWidth / 2}
              y={py(y) - 46}
              width={pillWidth}
              height={28}
              rx={14}
            />
            <text x={px(x)} y={py(y) - 27} textAnchor="middle">
              {label}
            </text>
            <circle cx={px(x)} cy={py(y)} r={8} />
          </g>
        )}
      </svg>
      <div
        id={id}
        className="location-picker__handle"
        role="slider"
        tabIndex={0}
        aria-label={t('mapa.posicao')}
        aria-valuetext={hasPoint ? t('mapa.posicaoValor', { x: Math.round(x), y: Math.round(y) }) : t('mapa.posicaoPorMarcar')}
        aria-valuenow={hasPoint ? Math.round(x) : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onKeyDown={handleKey}
      >
        <span className="location-picker__hint">
          {hasPoint ? t('mapa.arrasta') : t('mapa.clica')}
          {t('mapa.setas')}
        </span>
      </div>
    </div>
  )
}

export default LocationPicker
