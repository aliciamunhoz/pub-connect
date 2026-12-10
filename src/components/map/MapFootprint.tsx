import { pegadaDoLocal } from '../../data/mapa'
import type { CampusLocation } from '../../types'

type MapFootprintProps = {
  location: CampusLocation
  px: (value: number) => number
  py: (value: number) => number
}

function MapFootprint({ location, px, py }: MapFootprintProps) {
  const parts = pegadaDoLocal(location)
  const composite = parts.length > 1
  const rects = (className: string) =>
    parts.map((part, index) => (
      <rect
        key={`${className}-${index}`}
        className={className}
        x={px(part.x)}
        y={py(part.y)}
        width={px(part.width)}
        height={py(part.height)}
        rx={composite ? 2 : 6}
      />
    ))

  return (
    <>
      {rects(composite ? 'campus-map__area campus-map__area--outline' : 'campus-map__area')}
      {composite && rects('campus-map__area-fill')}
      <text className="campus-map__label" x={px(location.area.x) + 10} y={py(location.area.y) + 22}>
        {location.name}
      </text>
    </>
  )
}

export default MapFootprint
