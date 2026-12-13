import { pegadaDoLocal } from '../../data/mapa'
import type { CampusLocation, MapPoint } from '../../types'
import { CATEGORY_ICONS } from './cenario'

/** `px` e `py` convertem percentagens em coordenadas do SVG. */
type MapFootprintProps = {
  location: CampusLocation
  px: (value: number) => number
  py: (value: number) => number
}

/** Largura aproximada de um caráter da etiqueta (letra de 13 px). */
const CHAR_WIDTH = 7.2

/** Lado do ícone dentro da etiqueta e margens à volta do texto. */
const ICON = 22
const PADDING = 10

/**
 * Desenho do edifício. Os edifícios reais usam o contorno (`outline`); os criados no admin usam os retângulos
 * (`area` + `shape`), primeiro com os contornos e depois com o preenchimento por cima, para as junções não se verem.
 */
function Footprint({ location, px, py }: MapFootprintProps) {
  // Converte um polígono em percentagem para o atributo `points` do SVG.
  const points = (polygon: MapPoint[]) => polygon.map((point) => `${px(point.x)},${py(point.y)}`).join(' ')
  // Contorno vazio: o local já está desenhado no fundo (ex.: o campo de jogos), só leva o ponto e a etiqueta.
  if (location.outline && location.outline.length === 0) return null
  if (location.outline?.length) {
    return (
      <>
        {location.outline.map((polygon, index) => (
          <polygon key={index} className="campus-map__area" points={points(polygon)} />
        ))}
      </>
    )
  }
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
    </>
  )
}

/**
 * Edifício no mapa: o desenho, um ponto no sítio do local e a etiqueta com o ícone da categoria e o nome curto.
 * Com `labelAt`, a etiqueta fica afastada e ligada ao edifício por uma linha (como num mapa de campus impresso);
 * sem ela, fica logo por baixo do ponto.
 */
function MapFootprint({ location, px, py }: MapFootprintProps) {
  const Icon = CATEGORY_ICONS[location.category]
  const name = location.shortName ?? location.name
  const anchor = { x: px(location.x), y: py(location.y) }
  const label = location.labelAt ? { x: px(location.labelAt.x), y: py(location.labelAt.y) } : { x: anchor.x, y: anchor.y + 30 }
  // A etiqueta é um retângulo arredondado centrado no ponto da etiqueta, com o ícone à esquerda do nome.
  const width = ICON + PADDING * 2 + 6 + name.length * CHAR_WIDTH
  const height = 30
  const left = label.x - width / 2
  const top = label.y - height / 2

  return (
    <>
      <Footprint location={location} px={px} py={py} />
      {location.labelAt && <line className="campus-map__leader" x1={anchor.x} y1={anchor.y} x2={label.x} y2={label.y} />}
      <circle className="campus-map__anchor" cx={anchor.x} cy={anchor.y} r={4.5} />
      <g className="campus-map__tag">
        <rect x={left} y={top} width={width} height={height} rx={height / 2} />
        <circle className="campus-map__tag-icon" cx={left + PADDING + ICON / 2 - 4} cy={label.y} r={ICON / 2} />
        <Icon
          x={left + PADDING + ICON / 2 - 4 - 7}
          y={label.y - 7}
          width={14}
          height={14}
          strokeWidth={2.25}
          aria-hidden="true"
        />
        <text className="campus-map__label" x={left + PADDING + ICON + 2} y={label.y + 4.5}>
          {name}
        </text>
      </g>
    </>
  )
}

export default MapFootprint
