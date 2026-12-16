import { ArrowLeft } from 'lucide-react'
import {
  PISO_INICIAL,
  TIPO_SALA_LABELS,
  encontrarSala,
  locaisPorSala,
  nomeDaSala,
  pisosDoEdificio,
  procurarSalas,
} from '../../data/plantas'
import { useLanguage } from '../../context/useLanguage'
import { floorLabel, hoursLabel } from '../../i18n/labels'
import type { CampusLocation, CampusMap } from '../../types'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import SearchField from '../ui/SearchField'
import FloorPlanView from './FloorPlanView'
import type { TipoSala } from './plantasEstig'

/** Alterações ao estado da planta guardado no URL: piso, sala escolhida e pesquisa de salas. */
export type PlanChange = { piso?: string; sala?: string | null; qs?: string }

/**
 * `floorId`, `roomId` e `query` vêm do URL. Sem piso no URL, abre o piso da sala escolhida ou o da entrada.
 * `map` é o mapa do campus: a planta usa a mesma proporção, para o layout ser igual.
 */
export type BuildingPlanProps = {
  building: CampusLocation
  map: CampusMap
  locations: CampusLocation[]
  floorId: string | null
  roomId: string | null
  query: string
  onChange: (next: PlanChange) => void
  onBack: () => void
}

/** Número máximo de resultados mostrados na lista da pesquisa (os restantes ficam destacados na planta). */
const MAX_RESULTS = 12

/** Filtros rápidos por tipo de divisão, como os filtros por tipo de local no mapa do campus. */
const ROOM_FILTERS: TipoSala[] = ['anfiteatro', 'wc', 'incubadora', 'nucleo']

/**
 * Planta de um edifício com os pisos: à esquerda a pesquisa de salas e o detalhe da sala escolhida, à direita a
 * planta. Fica num ficheiro à parte (carregado só quando se abre a planta), porque os desenhos dos pisos são grandes.
 */
function BuildingPlan({ building, map, locations, floorId, roomId, query, onChange, onBack }: BuildingPlanProps) {
  const floors = pisosDoEdificio(building.planId)
  const { t, tc } = useLanguage()
  const linked = locaisPorSala(locations)
  const selected = encontrarSala(floors, roomId)
  // Piso mostrado: o do URL, senão o da sala escolhida, senão o da entrada principal.
  const floor = floors.find((item) => item.id === floorId) ?? selected?.piso ?? floors.find((item) => item.id === PISO_INICIAL) ?? floors[0]
  const results = procurarSalas(floors, query, linked)
  const searching = query.trim() !== ''
  const location = selected ? linked.get(selected.sala.id) : undefined

  return (
    <>
      <div className="campus-page__aside">
        <Button variant="secondary" size="sm" className="campus-page__back" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          {t('planta.voltar')}
        </Button>

        <Card as="section" aria-labelledby="planta-procurar">
          <h2 id="planta-procurar" className="campus-page__card-title">
            {t('planta.procurar')}
          </h2>
          <p className="campus-page__small">
            {t('planta.resumo', {
              building: building.shortName ?? building.name,
              floors: floors.length,
              rooms: floors.reduce((total, item) => total + item.salas.length, 0),
            })}
          </p>
          <SearchField
            label={t('planta.pesquisar')}
            placeholder={t('planta.pesquisarPlaceholder')}
            value={query}
            onValueChange={(value) => onChange({ qs: value })}
          />
          {/* Cada filtro é uma pesquisa pelo nome do tipo; clicar outra vez limpa a pesquisa. */}
          <div className="campus-page__chips" role="group" aria-label={t('planta.filtrar')}>
            {ROOM_FILTERS.map((tipo) => {
              const active = query === TIPO_SALA_LABELS[tipo]
              return (
                <Chip key={tipo} active={active} onClick={() => onChange({ qs: active ? '' : TIPO_SALA_LABELS[tipo] })}>
                  {TIPO_SALA_LABELS[tipo]}
                </Chip>
              )
            })}
          </div>
          {searching && results.length === 0 && <p className="campus-page__small">{t('planta.semResultados')}</p>}
          {searching && results.length > 0 && (
            <>
              <p className="campus-page__small">
                {tc(results.length, 'planta.encontradas.um', 'planta.encontradas.varios')}
                {results.length > MAX_RESULTS ? t('planta.primeiras', { max: MAX_RESULTS }) : ''}
              </p>
              <ul className="campus-page__results" aria-label={t('planta.salasEncontradas')}>
                {results.slice(0, MAX_RESULTS).map(({ piso, sala }) => (
                  <li key={sala.id}>
                    <button
                      type="button"
                      className="campus-page__result"
                      aria-pressed={sala.id === roomId}
                      onClick={() => onChange({ piso: piso.id, sala: sala.id })}
                    >
                      {nomeDaSala(sala)} · {floorLabel(piso.nome)}
                      {linked.get(sala.id) && <span className="campus-page__result-meta"> · {linked.get(sala.id)?.name}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card as="section" aria-labelledby="planta-sala" aria-live="polite">
          {selected ? (
            <>
              <h2 id="planta-sala" className="campus-page__card-title">
                {location?.name ?? nomeDaSala(selected.sala)}
              </h2>
              <ul className="campus-page__details">
                <li>
                  {building.shortName ?? building.name} · {floorLabel(selected.piso.nome)}
                  {location ? ` · ${nomeDaSala(selected.sala)}` : ''}
                </li>
                <li>{TIPO_SALA_LABELS[selected.sala.tipo]}</li>
                {location?.hours && <li>{t('planta.horario', { hours: hoursLabel(location.hours) })}</li>}
                {location?.capacity ? <li>{t('planta.capacidade', { capacity: location.capacity })}</li> : null}
                {location?.info?.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </>
          ) : (
            <>
              <h2 id="planta-sala" className="campus-page__card-title">
                {t('planta.nenhumaSala')}
              </h2>
              <p className="campus-page__small">{t('planta.escolhe')}</p>
            </>
          )}
        </Card>
      </div>

      <FloorPlanView
        buildingName={building.shortName ?? building.name}
        frame={map}
        floors={floors}
        floorId={floor.id}
        selectedRoomId={selected?.sala.id ?? null}
        matches={searching ? new Set(results.map(({ sala }) => sala.id)) : null}
        linked={linked}
        onFloorChange={(id) => onChange({ piso: id })}
        onSelectRoom={(id) => onChange({ piso: floor.id, sala: id })}
      />
    </>
  )
}

export default BuildingPlan
