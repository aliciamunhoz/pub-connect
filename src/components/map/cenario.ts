import { BookOpen, Building2, Landmark, Library, School, Utensils } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { LocationCategory, MapArea, MapPoint } from '../../types'

/** Ícone de cada categoria de local, usado no mapa e na legenda. */
export const CATEGORY_ICONS: Record<LocationCategory, LucideIcon> = {
  edificios: Building2,
  salas: School,
  bibliotecas: Library,
  estudo: BookOpen,
  cantinas: Utensils,
  servicos: Landmark,
}

/**
 * Elementos decorativos da planta do campus, em percentagem do mapa (como os locais).
 * Não são clicáveis: servem só para dar contexto (ruas, caminhos, estacionamento, jardins).
 */
export type CenarioCampus = {
  /** Estradas com trânsito (mais largas, com linha central). */
  roads: MapArea[]
  /** Caminhos pedonais entre os edifícios. */
  paths: MapArea[]
  /** Parque de estacionamento. */
  parking: MapArea
  /** Zonas ajardinadas um pouco mais escuras que o relvado. */
  gardens: MapArea[]
  /** Centro de cada árvore. */
  trees: MapPoint[]
  /** Onde fica a entrada principal (ponto na estrada). */
  entrance: MapPoint
}

/** Planta do campus da UPB: os espaços livres entre os edifícios do `data.json`. */
export const CENARIO: CenarioCampus = {
  roads: [
    // Avenida principal, ao fundo, que leva à entrada.
    { x: 0, y: 90, width: 100, height: 5 },
    // Rua interior entre o bloco central e a coluna da direita.
    { x: 69.8, y: 0, width: 3, height: 90 },
  ],
  paths: [
    { x: 2, y: 21, width: 67.8, height: 2 },
    { x: 2, y: 41, width: 67.8, height: 2 },
    { x: 45, y: 2, width: 2, height: 39 },
    { x: 19.5, y: 79, width: 2, height: 11 },
    { x: 52, y: 75, width: 2, height: 15 },
    { x: 72.8, y: 22.8, width: 23.2, height: 2 },
    { x: 72.8, y: 82.5, width: 12.2, height: 2 },
  ],
  parking: { x: 76, y: 51, width: 20, height: 11 },
  gardens: [
    { x: 2, y: 63, width: 13, height: 24 },
    { x: 58, y: 63, width: 10, height: 24 },
  ],
  trees: [
    { x: 5, y: 67 },
    { x: 11, y: 71 },
    { x: 6, y: 78 },
    { x: 12, y: 83 },
    { x: 28, y: 67 },
    { x: 27, y: 80 },
    { x: 44, y: 67 },
    { x: 45, y: 80 },
    { x: 61, y: 67 },
    { x: 66, y: 72 },
    { x: 60, y: 79 },
  ],
  entrance: { x: 97, y: 92.5 },
}
