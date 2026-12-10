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

/** Placa com o número de uma estrada nacional (ex.: N15). */
export type PlacaEstrada = MapPoint & { label: string }

/**
 * Elementos de contexto da planta do campus, em percentagem do mapa (como os locais).
 * Não são clicáveis: servem para situar o campus na cidade (estradas, rotundas, caminhos, estacionamento, jardins).
 */
export type CenarioCampus = {
  /** Contorno do terreno do campus. */
  campus: MapPoint[]
  /** Circular que contorna o campus a oeste e a norte (via principal). */
  ring: MapPoint[]
  /** Estrada nacional N15, que limita o campus a sudeste. */
  n15: MapPoint[]
  /** Ruas secundárias dos bairros à volta. */
  streets: MapPoint[][]
  /** Centro de cada rotunda. */
  roundabouts: MapPoint[]
  /** Placas com o número das estradas. */
  shields: PlacaEstrada[]
  /** Caminhos pedonais dentro do campus. */
  paths: MapArea[]
  /** Parque de estacionamento. */
  parking: MapArea
  /** Zonas ajardinadas. */
  gardens: MapArea[]
  /** Centro de cada árvore. */
  trees: MapPoint[]
  /** Entrada principal, junto à rotunda a noroeste. */
  entrance: MapPoint
}

/**
 * Planta esquemática do campus de Santa Apolónia (Bragança), traçada a partir da posição real das estradas:
 * a circular a oeste e a norte, a N15 em diagonal a sudeste e a rotunda da entrada junto à cantina.
 * A disposição interna dos edifícios é aproximada.
 */
export const CENARIO: CenarioCampus = {
  campus: [{ x: 19.0, y: 13.8 }, { x: 27.6, y: 7.8 }, { x: 48.3, y: 6.9 }, { x: 70.7, y: 9.5 }, { x: 84.5, y: 8.6 }, { x: 87.9, y: 20.7 }, { x: 96.6, y: 37.9 }, { x: 89.7, y: 46.6 }, { x: 72.4, y: 60.3 }, { x: 48.3, y: 81.0 }, { x: 34.5, y: 98.3 }, { x: 24.1, y: 120.7 }, { x: 19.0, y: 131.0 }, { x: 16.4, y: 103.4 }, { x: 15.5, y: 79.3 }, { x: 11.2, y: 65.5 }, { x: 5.2, y: 51.7 }, { x: 4.3, y: 37.9 }, { x: 9.5, y: 24.1 }],
  ring: [{ x: 15.9, y: 135.3 }, { x: 13.8, y: 103.4 }, { x: 12.9, y: 79.3 }, { x: 8.6, y: 65.5 }, { x: 1.7, y: 51.7 }, { x: 0.9, y: 37.9 }, { x: 6.9, y: 22.4 }, { x: 19.0, y: 10.3 }, { x: 27.6, y: 3.4 }, { x: 48.3, y: 2.6 }, { x: 70.7, y: 5.2 }, { x: 84.5, y: 3.4 }, { x: 93.1, y: -3.4 }, { x: 98.3, y: -17.2 }, { x: 110.3, y: -25.9 }],
  n15: [{ x: 15.9, y: 135.3 }, { x: 31.0, y: 100.0 }, { x: 48.3, y: 79.3 }, { x: 72.4, y: 58.6 }, { x: 93.1, y: 44.8 }, { x: 113.8, y: 31.0 }, { x: 117.2, y: 0.0 }, { x: 120.7, y: -6.9 }, { x: 136.2, y: -7.8 }],
  streets: [
    [{ x: 74.1, y: 69.0 }, { x: 110.3, y: 51.7 }, { x: 115.5, y: 50.0 }],
    [{ x: 63.8, y: 94.8 }, { x: 93.1, y: 98.3 }, { x: 106.9, y: 96.6 }],
    [{ x: -19.0, y: 47.4 }, { x: 0.9, y: 44.8 }],
    [{ x: 6.9, y: 22.4 }, { x: -19.0, y: 5.2 }],
    [{ x: 113.8, y: 31.0 }, { x: 141.4, y: 44.8 }],
    [{ x: 48.3, y: 2.6 }, { x: 41.4, y: -8.6 }],
  ],
  roundabouts: [{ x: 27.6, y: 3.4 }, { x: 15.9, y: 135.3 }, { x: 136.2, y: -7.8 }],
  shields: [{ label: 'N15', x: 94, y: 43.6 }, { label: 'N15', x: 39.7, y: 88.3 }],
  paths: [
    { x: 13.8, y: 22.9, width: 75.9, height: 1.8 },
    { x: 6.9, y: 38.3, width: 72.4, height: 1.7 },
    { x: 37.1, y: 51.7, width: 2.6, height: 23.3 },
    { x: 51.7, y: 51.7, width: 2.6, height: 17.3 },
  ],
  parking: { x: 31.0, y: 75.0, width: 10.4, height: 8.6 },
  gardens: [{ x: 67.2, y: 25.0, width: 22.5, height: 13.8 }, { x: 19.0, y: 93.1, width: 12.9, height: 15.5 }],
  trees: [{ x: 71.6, y: 29.3 }, { x: 78.4, y: 33.6 }, { x: 84.5, y: 29.3 }, { x: 74.1, y: 36.6 }, { x: 22.4, y: 96.6 }, { x: 27.6, y: 102.6 }, { x: 23.3, y: 106.9 }, { x: 33.6, y: 91.4 }, { x: 8.6, y: 44.8 }],
  entrance: { x: 27.6, y: 7.8 },
}
