import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { TIPO_SALA_LABELS, descricaoDoPiso, nomeDaSala } from '../../data/plantas'
import { useLanguage } from '../../context/useLanguage'
import { floorLabel, planTextLabel } from '../../i18n/labels'
import type { CampusLocation, CampusMap } from '../../types'
import type { PisoPlanta, TipoSala } from './plantasEstig'
import './FloorPlanView.css'

/**
 * `matches` são as divisões encontradas pela pesquisa (as outras ficam esbatidas); `null` quando não há pesquisa.
 * `linked` liga uma divisão ao local do mapa que lá funciona, para a destacar.
 * `frame` é o tamanho do mapa do campus: a planta usa a mesma proporção, para ocupar o mesmo espaço no ecrã.
 */
export type FloorPlanViewProps = {
  buildingName: string
  frame: CampusMap
  floors: PisoPlanta[]
  floorId: string
  selectedRoomId: string | null
  matches: Set<string> | null
  linked: Map<string, CampusLocation>
  onFloorChange: (floorId: string) => void
  onSelectRoom: (roomId: string) => void
}

/** Níveis de zoom: as salas são pequenas, por isso o zoom vai mais longe do que no mapa do campus. */
const ZOOM_STEPS = [1, 1.5, 2, 2.5, 3]

/** Tipos de divisão mostrados na legenda, pela ordem em que aparecem. */
const LEGEND: TipoSala[] = ['sala', 'anfiteatro', 'wc', 'incubadora', 'nucleo']

/**
 * Planta de um edifício com o mesmo layout do mapa do campus: moldura com a mesma proporção, separadores dos pisos
 * e zoom por cima do desenho, e a legenda por baixo.
 */
function FloorPlanView({ buildingName, frame, floors, floorId, selectedRoomId, matches, linked, onFloorChange, onSelectRoom }: FloorPlanViewProps) {
  const [zoomIndex, setZoomIndex] = useState(0)
  const { t } = useLanguage()
  const zoom = ZOOM_STEPS[zoomIndex]
  const floor = floors.find((item) => item.id === floorId) ?? floors[0]
  const { caixa } = floor

  const handleKey = (event: KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelectRoom(id)
    }
  }

  // Setas esquerda/direita mudam de separador, como nos separadores nativos.
  const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = floors[(index + step + floors.length) % floors.length]
    onFloorChange(next.id)
    document.getElementById(`piso-${next.id}`)?.focus()
  }

  // Quantas divisões de cada piso a pesquisa encontrou, para mostrar no separador.
  const countOn = (item: PisoPlanta) => (matches ? item.salas.filter((sala) => matches.has(sala.id)).length : null)

  return (
    <div className="floor-plan">
      <div
        className="floor-plan__frame"
        // Mesma proporção do mapa do campus, para a planta ocupar o mesmo espaço.
        style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
      >
        <div id="planta-piso" role="tabpanel" aria-labelledby={`piso-${floor.id}`} className="floor-plan__viewport">
          <svg
            className="floor-plan__svg"
            viewBox={`${caixa.x} ${caixa.y} ${caixa.width} ${caixa.height}`}
            // O zoom alarga o SVG nos dois sentidos; o desenho fica centrado e o contentor tem scroll.
            style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
            role="group"
            aria-label={t('planta.desenho', { building: buildingName, floor: floorLabel(floor.nome) })}
          >
            {floor.salas.map((sala) => {
              const location = linked.get(sala.id)
              const classes = [
                'floor-plan__room',
                `floor-plan__room--${sala.tipo}`,
                location ? 'floor-plan__room--linked' : null,
                sala.id === selectedRoomId ? 'floor-plan__room--selected' : null,
                matches && !matches.has(sala.id) ? 'floor-plan__room--dimmed' : null,
              ]
                .filter(Boolean)
                .join(' ')
              const label = location ? `${nomeDaSala(sala)}, ${location.name}` : nomeDaSala(sala)
              return (
                <g
                  key={sala.id}
                  className={classes}
                  role="button"
                  tabIndex={0}
                  aria-pressed={sala.id === selectedRoomId}
                  aria-label={label}
                  onClick={() => onSelectRoom(sala.id)}
                  onKeyDown={(event) => handleKey(event, sala.id)}
                >
                  <polygon points={sala.pontos} />
                  <text x={sala.x} y={sala.y} fontSize={sala.tamanho}>
                    {sala.numero}
                  </text>
                </g>
              )
            })}
            {/* Paredes e portas por cima das divisões, para os contornos ficarem sempre nítidos. */}
            <path className="floor-plan__doors" d={floor.portas} aria-hidden="true" />
            <path className="floor-plan__walls" d={floor.paredes} aria-hidden="true" />
            <g aria-hidden="true">
              {floor.legendas.map((legenda) => (
                <text
                  key={`${legenda.texto}-${legenda.x}-${legenda.y}`}
                  className="floor-plan__note"
                  x={legenda.x}
                  y={legenda.y}
                  fontSize={legenda.tamanho}
                >
                  {planTextLabel(legenda.texto)}
                </text>
              ))}
            </g>
          </svg>
        </div>

        {/* Separadores dos pisos por cima do desenho, no canto superior esquerdo (como os controlos do mapa). */}
        <div className="floor-plan__floors">
          <div className="floor-plan__tabs" role="tablist" aria-label={t('planta.pisosDe', { building: buildingName })}>
            {floors.map((item, index) => {
              const count = countOn(item)
              return (
                <button
                  key={item.id}
                  id={`piso-${item.id}`}
                  type="button"
                  role="tab"
                  className="floor-plan__tab"
                  aria-selected={item.id === floor.id}
                  aria-controls="planta-piso"
                  tabIndex={item.id === floor.id ? 0 : -1}
                  onClick={() => onFloorChange(item.id)}
                  onKeyDown={(event) => handleTabKey(event, index)}
                >
                  <span className="floor-plan__tab-name">{floorLabel(item.nome)}</span>
                  <span className="floor-plan__tab-meta">{count === null ? t('planta.divisoes', { count: item.salas.length }) : t('planta.encontradasPiso', { count })}</span>
                </button>
              )
            })}
          </div>
          <p className="floor-plan__caption">{descricaoDoPiso(floor)}</p>
        </div>

        <div className="floor-plan__zoom" role="group" aria-label={t('planta.zoom')}>
          <button
            type="button"
            aria-label={t('planta.aproximar')}
            disabled={zoomIndex === ZOOM_STEPS.length - 1}
            onClick={() => setZoomIndex((value) => Math.min(ZOOM_STEPS.length - 1, value + 1))}
          >
            +
          </button>
          <button
            type="button"
            aria-label={t('planta.afastar')}
            disabled={zoomIndex === 0}
            onClick={() => setZoomIndex((value) => Math.max(0, value - 1))}
          >
            −
          </button>
        </div>
      </div>

      <ul className="floor-plan__legend" aria-label={t('planta.legenda')}>
        {LEGEND.map((tipo) => (
          <li key={tipo} className="floor-plan__legend-item">
            <span className={`floor-plan__swatch floor-plan__swatch--${tipo}`} aria-hidden="true" />
            {TIPO_SALA_LABELS[tipo]}
          </li>
        ))}
        <li className="floor-plan__legend-item">
          <span className="floor-plan__swatch floor-plan__swatch--linked" aria-hidden="true" />
          {t('planta.comHorario')}
        </li>
        <li className="floor-plan__legend-item floor-plan__legend-note">{t('planta.simplificada')}</li>
      </ul>
    </div>
  )
}

export default FloorPlanView
