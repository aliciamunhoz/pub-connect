import type { MapArea, MapPoint } from '../../types'
import { CENARIO } from './cenario'

/** `px` e `py` convertem percentagens em coordenadas do SVG. */
type CampusGroundsProps = {
  px: (value: number) => number
  py: (value: number) => number
}

/**
 * Fundo da planta do campus: a cidade à volta, o terreno do campus, as estradas reais (circular e N15),
 * rotundas, caminhos, jardins, estacionamento e entrada. É só contexto (fica por baixo dos edifícios e
 * escondido dos leitores de ecrã).
 */
function CampusGrounds({ px, py }: CampusGroundsProps) {
  // Converte um retângulo em percentagem para os atributos de um `<rect>`.
  const box = (area: MapArea) => ({
    x: px(area.x),
    y: py(area.y),
    width: px(area.width),
    height: py(area.height),
  })
  // Converte uma lista de pontos em percentagem para o atributo `points` de uma linha ou polígono.
  const points = (list: MapPoint[]) => list.map((point) => `${px(point.x)},${py(point.y)}`).join(' ')
  const { parking, entrance } = CENARIO
  const parkingBox = box(parking)
  // Lugares de estacionamento: linhas verticais em cima e em baixo, com a faixa de circulação no meio.
  const bays = Array.from({ length: 5 }, (_, index) => parkingBox.x + ((index + 1) * parkingBox.width) / 6)
  const bayDepth = parkingBox.height * 0.3

  return (
    <g className="campus-grounds" aria-hidden="true">
      <rect className="campus-grounds__city" x={0} y={0} width={px(100)} height={py(100)} />
      {CENARIO.streets.map((street, index) => (
        <polyline key={`street-${index}`} className="campus-grounds__street" points={points(street)} />
      ))}
      <polygon className="campus-grounds__campus" points={points(CENARIO.campus)} />

      {CENARIO.gardens.map((area, index) => (
        <rect key={`garden-${index}`} className="campus-grounds__garden" {...box(area)} rx={14} />
      ))}
      {CENARIO.paths.map((area, index) => (
        <rect key={`path-${index}`} className="campus-grounds__path" {...box(area)} rx={4} />
      ))}

      {/* Estradas: primeiro o contorno (mais largo) e depois o miolo, para parecerem vias com berma. */}
      <polyline className="campus-grounds__road-edge campus-grounds__road-edge--minor" points={points(CENARIO.n15)} />
      <polyline className="campus-grounds__road campus-grounds__road--minor" points={points(CENARIO.n15)} />
      <polyline className="campus-grounds__road-edge" points={points(CENARIO.ring)} />
      <polyline className="campus-grounds__road" points={points(CENARIO.ring)} />
      {CENARIO.roundabouts.map((point) => (
        <g key={`${point.x}-${point.y}`} className="campus-grounds__roundabout">
          <circle cx={px(point.x)} cy={py(point.y)} r={22} />
          <circle className="campus-grounds__roundabout-island" cx={px(point.x)} cy={py(point.y)} r={9} />
        </g>
      ))}
      {CENARIO.shields.map((shield) => (
        <g key={`${shield.label}-${shield.x}`} className="campus-grounds__shield">
          <rect x={px(shield.x) - 22} y={py(shield.y) - 12} width={44} height={24} rx={5} />
          <text x={px(shield.x)} y={py(shield.y) + 5}>
            {shield.label}
          </text>
        </g>
      ))}

      <g className="campus-grounds__parking">
        <rect className="campus-grounds__parking-lot" {...parkingBox} rx={5} />
        {bays.map((x) => (
          <g key={x}>
            <line x1={x} y1={parkingBox.y} x2={x} y2={parkingBox.y + bayDepth} />
            <line x1={x} y1={parkingBox.y + parkingBox.height - bayDepth} x2={x} y2={parkingBox.y + parkingBox.height} />
          </g>
        ))}
        <rect
          className="campus-grounds__parking-sign"
          x={parkingBox.x + parkingBox.width / 2 - 11}
          y={parkingBox.y + parkingBox.height / 2 - 11}
          width={22}
          height={22}
          rx={5}
        />
        <text
          className="campus-grounds__parking-letter"
          x={parkingBox.x + parkingBox.width / 2}
          y={parkingBox.y + parkingBox.height / 2 + 5}
        >
          P
        </text>
      </g>

      {CENARIO.trees.map((tree) => (
        <g key={`${tree.x}-${tree.y}`} className="campus-grounds__tree">
          <circle cx={px(tree.x)} cy={py(tree.y)} r={12} />
          <circle className="campus-grounds__tree-top" cx={px(tree.x) - 3} cy={py(tree.y) - 3} r={6} />
        </g>
      ))}

      {/* Entrada principal: marcador junto à rotunda a noroeste, com o nome ao lado. */}
      <g className="campus-grounds__entrance">
        <circle cx={px(entrance.x)} cy={py(entrance.y)} r={7} />
        <text className="campus-grounds__caption" x={px(entrance.x) + 14} y={py(entrance.y) + 4}>
          Entrada principal
        </text>
      </g>
    </g>
  )
}

export default CampusGrounds
