import { pegadaDoLocal } from '../../data/mapa'
import type { CampusLocation } from '../../types'

/** `px` e `py` convertem percentagens em coordenadas do SVG. */
type MapFootprintProps = {
  location: CampusLocation
  px: (value: number) => number
  py: (value: number) => number
}

/** Largura aproximada de um caráter do nome (letra de 14 px). */
const CHAR_WIDTH = 7.6

/**
 * Divide o nome em duas linhas quando não cabe na largura dada.
 * Prefere partir no " · " (ex.: "Edifício A · Salas de aula"); senão, no espaço mais perto do meio.
 */
function linhasDoNome(name: string, width: number): string[] {
  if (name.length * CHAR_WIDTH <= width) return [name]
  const dot = name.indexOf(' · ')
  if (dot > 0) return [name.slice(0, dot), name.slice(dot + 3)]
  const middle = name.length / 2
  // Espaço mais próximo do meio do nome.
  const cut = [...name].reduce((best, char, index) => (char === ' ' && Math.abs(index - middle) < Math.abs(best - middle) ? index : best), -1)
  return cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : [name]
}

/**
 * Desenha o edifício (área principal e partes extra) como uma só forma: primeiro os contornos, depois o preenchimento por cima, para as linhas internas desaparecerem.
 */
function MapFootprint({ location, px, py }: MapFootprintProps) {
  const parts = pegadaDoLocal(location)
  // Edifícios com várias partes: desenha primeiro os contornos e depois o preenchimento, para as junções não se verem.
  const composite = parts.length > 1
  const lines = linhasDoNome(location.name, px(location.area.width) - 8)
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
      {/* Nome centrado por baixo do marcador; em edifícios estreitos parte-se em duas linhas. */}
      <text className="campus-map__label" x={px(location.x)} y={py(location.y) + 36}>
        {lines.map((line, index) => (
          <tspan key={line} x={px(location.x)} dy={index === 0 ? 0 : 16}>
            {line}
          </tspan>
        ))}
      </text>
    </>
  )
}

export default MapFootprint
