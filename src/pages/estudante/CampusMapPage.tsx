import { Suspense, lazy } from 'react'
import { useSearchParams } from 'react-router-dom'
import CampusMapView from '../../components/map/CampusMapView'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { locaisVisiveis } from '../../data/locaisAdmin'
import { filtrarLocais, isLocationCategory, LOCATION_FILTERS } from '../../data/mapa'
import { useDb } from '../../data/useDb'
import { useLanguage } from '../../context/useLanguage'
import { buildingLabel, hoursLabel, locationCategoryLabel } from '../../i18n/labels'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { usePlantaNoUrl } from '../../hooks/usePlantaNoUrl'
import type { CampusLocation, LocationCategory } from '../../types'
import './CampusMapPage.css'

/** Planta dos pisos, carregada só quando se abre (os desenhos dos pisos são grandes). */
const BuildingPlan = lazy(() => import('../../components/map/BuildingPlan'))

/** Filtros do mapa guardados no URL. */
type MapParams = { tipo?: LocationCategory | null; q?: string; local?: string | null }

/**
 * Mapa do campus do estudante: pesquisa, filtros por categoria e detalhe do local escolhido. Os edifícios com
 * planta (a ESTiG) abrem a planta dos pisos, com `planta`, `piso`, `sala` e `qs` (pesquisa de salas) no URL.
 */
function CampusMapPage() {
  const { t, tc } = useLanguage()
  useDocumentTitle(t('mapa.titulo'))
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  // Estado da planta dos pisos no URL; o hook é chamado antes de os dados estarem prontos (regras dos hooks).
  const { planBuilding, floorId, roomId, roomQuery, openPlan, closePlan, changePlan } = usePlantaNoUrl(db ? locaisVisiveis(db) : [])

  // Filtros e local selecionado vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const category = isLocationCategory(typeParam) ? typeParam : null
  const query = params.get('q') ?? ''
  const localParam = params.get('local')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="campus-page__muted">{t('mapa.erroCarregar', { error })}</p>
  if (!db) return <p className="campus-page__muted">{t('comum.aCarregar')}</p>

  const locations = locaisVisiveis(db)
  const matches = filtrarLocais(locations, category, query)
  const filtering = !!category || query.trim() !== ''
  const selected = locations.find((item) => item.id === localParam) ?? null
  const parentOf = (location: CampusLocation) => locations.find((item) => item.id === location.parentId) ?? null

  const update = (next: MapParams) => {
    const merged = new URLSearchParams(params)
    // `undefined` mantém o valor atual; `null` limpa-o.
    const nextCategory = next.tipo === undefined ? category : next.tipo
    const nextQuery = next.q ?? query
    if (nextCategory) merged.set('tipo', nextCategory)
    else merged.delete('tipo')
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    let nextLocal = next.local === undefined ? localParam : next.local
    // Ao mudar a pesquisa, mantém o local escolhido se ainda aparecer; senão, seleciona o primeiro resultado.
    if (next.local === undefined && (next.tipo !== undefined || next.q !== undefined)) {
      const found = filtrarLocais(locations, nextCategory, nextQuery)
      const searching = !!nextCategory || nextQuery.trim() !== ''
      nextLocal = searching && found.length > 0 ? (found.some((item) => item.id === localParam) ? localParam : found[0].id) : null
    }
    if (nextLocal) merged.set('local', nextLocal)
    else merged.delete('local')
    setParams(merged, { replace: true })
  }

  const select = (id: string) => {
    const location = locations.find((item) => item.id === id)
    // Clicar num edifício com planta (a ESTiG) abre logo a planta dos pisos.
    if (location?.planId) openPlan(location)
    else update({ local: id })
  }
  // Texto anunciado aos leitores de ecrã com o resultado da pesquisa.
  const status = filtering
    ? matches.length === 0
      ? t('mapa.nenhumEncontrado')
      : `${tc(matches.length, 'mapa.encontrados.um', 'mapa.encontrados.varios')}${selected ? ` · ${t('mapa.destacado', { name: selected.name })}` : ''}`
    : selected
      ? t('mapa.destacado', { name: selected.name })
      : ''

  return (
    <div className="campus-page">
      <header className="campus-page__header">
        <h1 className="campus-page__title">{t('mapa.titulo')}</h1>
        <p className="campus-page__muted">{t('mapa.subtitulo')}</p>
      </header>

      <div className="campus-page__layout">
        {planBuilding ? (
          <Suspense fallback={<p className="campus-page__muted">{t('mapa.aCarregarPlanta')}</p>}>
            <BuildingPlan
              building={planBuilding}
              map={db.campusMap}
              locations={locations}
              floorId={floorId}
              roomId={roomId}
              query={roomQuery}
              onChange={changePlan}
              onBack={closePlan}
            />
          </Suspense>
        ) : (
          <>
            <div className="campus-page__aside">
              <Card as="section" aria-labelledby="mapa-procurar">
                <h2 id="mapa-procurar" className="campus-page__card-title">
                  {t('mapa.procurar')}
                </h2>
                <SearchField
                  label={t('mapa.pesquisar')}
                  placeholder={t('mapa.pesquisarPlaceholder')}
                  value={query}
                  onValueChange={(value) => update({ q: value })}
                />
                <div className="campus-page__chips" role="group" aria-label={t('mapa.filtrar')}>
                  {LOCATION_FILTERS.map((filter) => (
                    <Chip
                      key={filter.value}
                      active={category === filter.value}
                      onClick={() => update({ tipo: category === filter.value ? null : filter.value })}
                    >
                      {filter.label}
                    </Chip>
                  ))}
                </div>
                {filtering && matches.length === 0 && (
                  <div className="campus-page__empty">
                    <p className="campus-page__small">{t('mapa.semResultados')}</p>
                    <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
                      {t('mapa.limpar')}
                    </Button>
                  </div>
                )}
                {filtering && matches.length > 1 && (
                  <ul className="campus-page__results" aria-label={t('mapa.locaisEncontrados')}>
                    {matches.map((location) => (
                      <li key={location.id}>
                        <button
                          type="button"
                          className="campus-page__result"
                          aria-pressed={location.id === selected?.id}
                          onClick={() => select(location.id)}
                        >
                          {location.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card as="section" aria-labelledby="mapa-local" aria-live="polite">
                {selected ? (
                  <>
                    <h2 id="mapa-local" className="campus-page__card-title">
                      {selected.name}
                    </h2>
                    <ul className="campus-page__details">
                      <li>{selected.building ? buildingLabel(selected.building) : locationCategoryLabel(selected.category)}</li>
                      {selected.hours && <li>{t('planta.horario', { hours: hoursLabel(selected.hours) })}</li>}
                      {selected.info?.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    {selected.planId && (
                      <Button className="campus-page__button" onClick={() => openPlan(selected)}>
                        {t('mapa.verSalasBotao')}
                      </Button>
                    )}
                    {selected.planRoom && parentOf(selected)?.planId && (
                      <Button className="campus-page__button" onClick={() => openPlan(parentOf(selected) as CampusLocation, selected.planRoom)}>
                        {t('mapa.verNaPlanta', { name: parentOf(selected)?.shortName ?? parentOf(selected)?.name ?? '' })}
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <h2 id="mapa-local" className="campus-page__card-title">
                      {t('mapa.nenhumLocal')}
                    </h2>
                    <p className="campus-page__small">
                      {t('mapa.escolhe')}
                    </p>
                  </>
                )}
              </Card>
            </div>

            <CampusMapView
              map={db.campusMap}
              locations={locations}
              matches={new Set((filtering ? matches : locations).map((item) => item.id))}
              selectedId={selected?.id ?? null}
              onSelect={select}
            />
          </>
        )}
      </div>

      <p className="sr-only" role="status">
        {status}
      </p>
    </div>
  )
}

export default CampusMapPage
