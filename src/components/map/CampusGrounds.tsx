import type { MapArea } from '../../types'
import { CENARIO } from './cenario'

/** `px` e `py` convertem percentagens em coordenadas do SVG. */
type CampusGroundsProps = {
  px: (value: number) => number
  py: (value: number) => number
}

/**
 * Fundo da planta do campus: relvado, jardins, caminhos, estradas, estacionamento, árvores e entrada.
 * É só decorativo (fica por baixo dos edifícios e escondido dos leitores de ecrã).
 */
function CampusGrounds({ px, py }: CampusGroundsProps) {
  // Converte um retângulo em percentagem para os atributos de um `<rect>`.
  const box = (area: MapArea) => ({
    x: px(area.x),
    y: py(area.y),
    width: px(area.width),
    height: py(area.height),
  })
  const { parking, entrance } = CENARIO
  const parkingBox = box(parking)
  // Lugares de estacionamento: linhas verticais em cima e em baixo, com a faixa de circulação no meio.
  const bays = Array.from({ length: 9 }, (_, index) => parkingBox.x + ((index + 1) * parkingBox.width) / 10)
  const bayDepth = parkingBox.height * 0.32

  return (
    <g className="campus-grounds" aria-hidden="true">
      <rect className="campus-grounds__grass" x={0} y={0} width={px(100)} height={py(100)} />
      {CENARIO.gardens.map((area, index) => (
        <rect key={`garden-${index}`} className="campus-grounds__garden" {...box(area)} rx={18} />
      ))}
      {CENARIO.paths.map((area, index) => (
        <rect key={`path-${index}`} className="campus-grounds__path" {...box(area)} rx={6} />
      ))}
      {CENARIO.roads.map((area, index) => {
        const road = box(area)
        const horizontal = road.width > road.height
        // Linha central tracejada, ao longo do lado maior da estrada.
        const line = horizontal
          ? { x1: road.x, y1: road.y + road.height / 2, x2: road.x + road.width, y2: road.y + road.height / 2 }
          : { x1: road.x + road.width / 2, y1: road.y, x2: road.x + road.width / 2, y2: road.y + road.height }
        return (
          <g key={`road-${index}`}>
            <rect className="campus-grounds__road" {...road} />
            <line className="campus-grounds__road-line" {...line} />
          </g>
        )
      })}

      <g className="campus-grounds__parking">
        <rect className="campus-grounds__parking-lot" {...parkingBox} rx={6} />
        {bays.map((x) => (
          <g key={x}>
            <line x1={x} y1={parkingBox.y} x2={x} y2={parkingBox.y + bayDepth} />
            <line x1={x} y1={parkingBox.y + parkingBox.height - bayDepth} x2={x} y2={parkingBox.y + parkingBox.height} />
          </g>
        ))}
        <rect
          className="campus-grounds__parking-sign"
          x={parkingBox.x + 8}
          y={parkingBox.y + parkingBox.height / 2 - 11}
          width={22}
          height={22}
          rx={5}
        />
        <text className="campus-grounds__parking-letter" x={parkingBox.x + 19} y={parkingBox.y + parkingBox.height / 2 + 5}>
          P
        </text>
        <text className="campus-grounds__caption" x={parkingBox.x + 36} y={parkingBox.y + parkingBox.height / 2 + 4}>
          Estacionamento
        </text>
      </g>

      {CENARIO.trees.map((tree) => (
        <g key={`${tree.x}-${tree.y}`} className="campus-grounds__tree">
          <circle cx={px(tree.x)} cy={py(tree.y)} r={13} />
          <circle className="campus-grounds__tree-top" cx={px(tree.x) - 3} cy={py(tree.y) - 3} r={7} />
        </g>
      ))}

      {/* Entrada principal: portão na avenida, com o nome por baixo. */}
      <g className="campus-grounds__entrance">
        <rect x={px(entrance.x) - 4} y={py(90) - 6} width={8} height={py(5) + 12} rx={3} />
        <text className="campus-grounds__caption" x={px(entrance.x) - 10} y={py(99)} textAnchor="end">
          Entrada principal
        </text>
      </g>
    </g>
  )
}

export default CampusGrounds
