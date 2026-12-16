import { CalendarDays } from 'lucide-react'
import { Suspense, lazy } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'
import CampusMapView from '../../components/map/CampusMapView'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SearchField from '../../components/ui/SearchField'
import { filtrarLocaisAdmin, locaisDoAdmin, locaisVisiveis, metaDoLocal } from '../../data/locaisAdmin'
import { LOCATION_FILTERS, isLocationCategory } from '../../data/mapa'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { usePlantaNoUrl } from '../../hooks/usePlantaNoUrl'
import type { LocationCategory } from '../../types'
import '../estudante/CampusMapPage.css'
import './CampusMapPage.css'

/** Planta dos pisos, carregada só quando se abre (os desenhos dos pisos são grandes). */
const BuildingPlan = lazy(() => import('../../components/map/BuildingPlan'))

/** Filtros do mapa guardados no URL. */
type MapParams = { tipo?: LocationCategory | null; q?: string; local?: string | null }

/** Mapa do campus do administrador: lista de locais, filtros e acesso à edição. */
function AdminCampusMapPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('mapa.titulo'))
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  // Planta dos pisos (ex.: ESTiG), igual à dos outros perfis.
  const { planBuilding, floorId, roomId, roomQuery, openPlan, closePlan, changePlan } = usePlantaNoUrl(db ? locaisVisiveis(db) : [])

  // Filtros e local selecionado vêm do URL, para o link e o botão "voltar" manterem o estado.
  const typeParam = params.get('tipo')
  const category = isLocationCategory(typeParam) ? typeParam : null
  const query = params.get('q') ?? ''
  const localParam = params.get('local')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="campus-page__muted">{t('mapa.erroCarregar', { error })}</p>
  if (!db) return <p className="campus-page__muted">{t('comum.aCarregar')}</p>

  // A lista mostra todos os locais (incluindo rascunhos e escondidos); o mapa só os visíveis.
  const all = locaisDoAdmin(db)
  const listed = filtrarLocaisAdmin(all, category, query)
  const onMap = locaisVisiveis(db)
  const filtering = !!category || query.trim() !== ''
  // Locais em destaque no mapa: os filtrados ou, sem filtro, todos os visíveis.
  const matches = new Set((filtering ? listed : onMap).map((item) => item.id))
  const selected = all.find((item) => item.id === localParam) ?? null

  const update = (next: MapParams) => {
    const merged = new URLSearchParams(params)
    // `undefined` mantém o valor atual; `null` limpa-o.
    const nextCategory = next.tipo === undefined ? category : next.tipo
    const nextQuery = next.q ?? query
    if (nextCategory) merged.set('tipo', nextCategory)
    else merged.delete('tipo')
    if (nextQuery) merged.set('q', nextQuery)
    else merged.delete('q')
    const nextLocal = next.local === undefined ? localParam : next.local
    if (nextLocal) merged.set('local', nextLocal)
    else merged.delete('local')
    setParams(merged, { replace: true })
  }

  return (
    <div className="campus-page">
      <header className="admin-map__header">
        <div className="campus-page__header">
          <h1 className="campus-page__title">{t('mapa.titulo')}</h1>
          <p className="campus-page__muted">{t('mapaAdmin.subtitulo')}</p>
        </div>
        <Link to="/admin/mapa/locais/novo" className="btn btn--primary btn--md">
          {t('mapaAdmin.adicionar')}
        </Link>
      </header>

      <div className="campus-page__layout">
        {planBuilding ? (
          <Suspense fallback={<p className="campus-page__muted">{t('mapa.aCarregarPlanta')}</p>}>
            <BuildingPlan
              building={planBuilding}
              map={db.campusMap}
              locations={onMap}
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
              <Card as="section" aria-labelledby="admin-mapa-procurar">
                <h2 id="admin-mapa-procurar" className="campus-page__card-title">
                  {t('mapaAdmin.locais')}
                </h2>
                <SearchField
                  label={t('mapa.pesquisar')}
                  placeholder={t('mapaAdmin.pesquisarPlaceholder')}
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
              </Card>

              <Card as="section" aria-labelledby="admin-mapa-registados">
                <h2 id="admin-mapa-registados" className="campus-page__card-title">
                  {t('mapaAdmin.registados', { count: listed.length })}
                </h2>
                {listed.length === 0 ? (
                  <div className="campus-page__empty">
                    <p className="campus-page__small">{t('mapa.semResultados')}</p>
                    <Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>
                      {t('mapa.limpar')}
                    </Button>
                  </div>
                ) : (
                  <ul className="admin-map__list">
                    {listed.map((location) => (
                      <li
                        key={location.id}
                        className={`admin-map__item${location.id === selected?.id ? ' admin-map__item--selected' : ''}`}
                      >
                        <span className="admin-map__icon" aria-hidden="true">
                          <CalendarDays size={16} strokeWidth={2} />
                        </span>
                        <div className="admin-map__text">
                          <button
                            type="button"
                            className="admin-map__name"
                            aria-pressed={location.id === selected?.id}
                            onClick={() => update({ local: location.id })}
                          >
                            {location.name}
                          </button>
                          <span className="admin-map__meta">{metaDoLocal(location)}</span>
                        </div>
                        {location.status === 'rascunho' && <Badge tone="warning">{t('mapaAdmin.rascunho')}</Badge>}
                        <Link
                          to={`/admin/mapa/locais/${encodeURIComponent(location.id)}/editar`}
                          className="admin-map__edit"
                          aria-label={t('mapaAdmin.editarDe', { name: location.name })}
                        >
                          {t('mapaAdmin.editar')}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <CampusMapView
              map={db.campusMap}
              locations={onMap}
              matches={matches}
              selectedId={selected?.id ?? null}
              onSelect={(id) => {
                // Clicar num edifício com planta (a ESTiG) abre a planta dos pisos.
                const location = onMap.find((item) => item.id === id)
                if (location?.planId) openPlan(location)
                else update({ local: id })
              }}
            />
          </>
        )}
      </div>

      <p className="sr-only" role="status">
        {selected ? t('mapa.destacado', { name: selected.name }) : t('mapaAdmin.naLista', { count: listed.length })}
      </p>
    </div>
  )
}

export default AdminCampusMapPage
