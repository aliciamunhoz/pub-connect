import { useSearchParams } from 'react-router-dom'
import type { PlanChange } from '../components/map/BuildingPlan'
import type { CampusLocation } from '../types'

/** Chaves do URL usadas pela planta dos pisos. */
const PLAN_KEYS = ['planta', 'piso', 'sala', 'qs']

/**
 * Estado da planta dos pisos guardado no URL (`planta`, `piso`, `sala` e `qs`, a pesquisa de salas), partilhado
 * pelos mapas de todos os perfis. Assim o link e o botão "voltar" do browser mantêm o piso e a sala escolhidos.
 */
export function usePlantaNoUrl(locations: CampusLocation[]) {
  const [params, setParams] = useSearchParams()
  // Edifício cuja planta está aberta (só conta se tiver planta).
  const planBuilding = locations.find((item) => item.id === params.get('planta') && item.planId) ?? null

  /** Abre a planta de um edifício; com `sala`, já com essa sala escolhida (o piso passa a ser o da sala). */
  const openPlan = (building: CampusLocation, sala?: string) => {
    const merged = new URLSearchParams(params)
    merged.set('planta', building.id)
    // Vindo de uma sala, mantém o local escolhido; vindo do edifício, o local passa a ser o edifício.
    merged.set('local', sala ? (params.get('local') ?? building.id) : building.id)
    merged.delete('piso')
    merged.delete('qs')
    if (sala) merged.set('sala', sala)
    else merged.delete('sala')
    setParams(merged)
  }

  /** Fecha a planta e volta ao mapa do campus, com o edifício selecionado. */
  const closePlan = () => {
    const merged = new URLSearchParams(params)
    PLAN_KEYS.forEach((key) => merged.delete(key))
    if (planBuilding) merged.set('local', planBuilding.id)
    setParams(merged)
  }

  /** Muda de piso, de sala ou de pesquisa sem criar uma entrada nova no histórico. */
  const changePlan = (next: PlanChange) => {
    const merged = new URLSearchParams(params)
    if (next.piso) merged.set('piso', next.piso)
    if (next.sala !== undefined) {
      if (next.sala) merged.set('sala', next.sala)
      else merged.delete('sala')
    }
    if (next.qs !== undefined) {
      if (next.qs) merged.set('qs', next.qs)
      else merged.delete('qs')
    }
    setParams(merged, { replace: true })
  }

  return {
    planBuilding,
    floorId: params.get('piso'),
    roomId: params.get('sala'),
    roomQuery: params.get('qs') ?? '',
    openPlan,
    closePlan,
    changePlan,
  }
}
