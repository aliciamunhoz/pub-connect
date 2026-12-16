import { useLanguage } from '../../context/useLanguage'
import { planTextLabel } from '../../i18n/labels'
import { CENARIO } from './cenario'
import type { CamadaCampus } from './cenario'

/** Tamanho do desenho, para a barra de escala e o norte ficarem nos cantos. */
type CampusGroundsProps = {
  width: number
  height: number
}

/** Ordem das camadas de terreno: das que ficam por baixo para as que ficam por cima. */
const CAMADAS: CamadaCampus[] = ['citybld', 'avenue', 'road', 'campus', 'park', 'field', 'river', 'parking', 'gray']

/**
 * Fundo do mapa do campus: a cidade, as ruas, o rio, as zonas verdes e os edifícios sem nome, mais as entradas,
 * a paragem de autocarro, os parques, os nomes das ruas, a escala e o norte. É só contexto: fica por baixo dos
 * edifícios e escondido dos leitores de ecrã.
 */
function CampusGrounds({ width, height }: CampusGroundsProps) {
  const { entradas, paragem, parques, capela, nomes, pixeisPor100m } = CENARIO
  const { t } = useLanguage()
  // Cantos para a escala (em baixo à esquerda) e para o norte (em baixo à direita).
  const scaleX = 24
  const scaleY = height - 28
  const northX = width - 44
  const northY = height - 56

  return (
    <g className="campus-grounds" aria-hidden="true">
      <rect className="campus-grounds__city" x={0} y={0} width={width} height={height} />
      {CAMADAS.map((camada) => (
        <path key={camada} className={`campus-grounds__layer campus-grounds__layer--${camada}`} d={CENARIO.camadas[camada]} />
      ))}

      {/* Nomes das ruas, do rio e do campus, rodados ao longo da via. */}
      {nomes.map((nome) => (
        <text
          key={nome.texto}
          className={`campus-grounds__name campus-grounds__name--${nome.tipo}`}
          x={nome.x}
          y={nome.y}
          transform={`rotate(${nome.angulo} ${nome.x} ${nome.y})`}
        >
          {nome.texto}
        </text>
      ))}

      {/* Capela: uma cruz pequena com o nome. */}
      <g className="campus-grounds__chapel">
        <path d={`M${capela.x} ${capela.y - 9}v18M${capela.x - 5} ${capela.y - 4}h10`} />
        <text className="campus-grounds__caption" x={capela.x + 9} y={capela.y + 4}>
          {t('mapa.capela')}
        </text>
      </g>

      {parques.map((parque) => (
        <g key={`${parque.x}-${parque.y}`} className="campus-grounds__sign campus-grounds__sign--parking">
          <rect x={parque.x - 10} y={parque.y - 10} width={20} height={20} rx={4} />
          <text x={parque.x} y={parque.y + 5}>
            P
          </text>
        </g>
      ))}

      <g className="campus-grounds__sign campus-grounds__sign--bus">
        <rect x={paragem.x - 20} y={paragem.y - 10} width={40} height={20} rx={4} />
        <text x={paragem.x} y={paragem.y + 4}>
          BUS
        </text>
        <text className="campus-grounds__caption" x={paragem.x + 26} y={paragem.y + 4}>
          {planTextLabel(paragem.nome)}
        </text>
      </g>

      {/* Entradas do campus: círculo com uma seta. */}
      {entradas.map((entrada) => (
        <g key={`${entrada.x}-${entrada.y}`} className="campus-grounds__entrance">
          <circle cx={entrada.x} cy={entrada.y} r={10} />
          <path d={`M${entrada.x - 3} ${entrada.y - 5}l7 5l-7 5z`} />
          <text className="campus-grounds__caption" x={entrada.x + 15} y={entrada.y + 4}>
            {t('mapa.entrada')}
          </text>
        </g>
      ))}

      {/* Barra de escala de 100 m. */}
      <g className="campus-grounds__scale">
        <path d={`M${scaleX} ${scaleY - 6}v12M${scaleX} ${scaleY}h${pixeisPor100m}M${scaleX + pixeisPor100m} ${scaleY - 6}v12`} />
        <text x={scaleX + pixeisPor100m + 8} y={scaleY + 4}>
          100 m
        </text>
      </g>

      {/* Norte: o mapa está orientado com o norte para cima. */}
      <g className="campus-grounds__north">
        <circle cx={northX} cy={northY} r={22} />
        <path d={`M${northX} ${northY - 15}l7 24l-7 -5l-7 5z`} />
        <text x={northX} y={northY - 27}>
          N
        </text>
      </g>
    </g>
  )
}

export default CampusGrounds
