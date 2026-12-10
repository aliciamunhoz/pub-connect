import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import SearchField from '../../components/ui/SearchField'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import Tabs from '../../components/ui/Tabs'
import { adminEventPath } from '../../data/eventosAdmin'
import {
  ESTADO_PARTICIPANTE,
  POR_PAGINA_PARTICIPANTES,
  SEPARADORES_ADMIN_PARTICIPANTES,
  anoDe,
  cursoCurto,
  isSeparadorAdminParticipantes,
  participantesAdmin,
  pesquisarParticipantes,
} from '../../data/participantesAdmin'
import type { SeparadorAdminParticipantes } from '../../data/participantesAdmin'
import type { Participante } from '../../data/participantes'
import { useDb } from '../../data/useDb'
import { paginar, paginasVisiveis } from '../../data/utilizadores'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import '../../components/admin/UserForm.css'
import './UsersPage.css'
import './EventParticipantsPage.css'

/** Colunas da tabela de participantes. */
const columns: TableColumn<Participante>[] = [
  { key: 'nome', header: 'Nome', emphasis: true, render: ({ user }) => user.name },
  { key: 'curso', header: 'Curso', render: ({ user }) => cursoCurto(user) },
  { key: 'ano', header: 'Ano', render: ({ user }) => anoDe(user) },
  { key: 'email', header: 'Email', render: ({ user }) => user.email },
  { key: 'inscricao', header: 'Inscrição', render: ({ registration }) => formatDate(registration.registeredAt) },
  {
    key: 'estado',
    header: 'Estado',
    render: ({ registration }) => {
      const status = ESTADO_PARTICIPANTE[registration.status]
      return <Badge tone={status.tone}>{status.label}</Badge>
    },
  },
]

/** Mensagem de lista vazia em cada separador. */
const EMPTY: Record<SeparadorAdminParticipantes, string> = {
  inscritos: 'Ainda não há inscrições confirmadas.',
  'por-validar': 'Não há inscrições por validar.',
  'lista-espera': 'Ninguém está em lista de espera.',
  cancelados: 'Não há inscrições canceladas.',
}

/** Participantes de um evento para o administrador: separadores por estado, pesquisa e paginação. */
function EventParticipantsPage() {
  const { eventId = '' } = useParams()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const event = db?.events.find((item) => item.id === eventId) ?? null
  useDocumentTitle(event ? `Participantes · ${event.title}` : 'Participantes do evento')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db) return <p className="user-form__muted">A carregar…</p>
  if (!event) return <NotFoundPage />

  const groups = participantesAdmin(db, event.id)
  const tabParam = params.get('separador')
  // Sem separador no URL, abre "Por validar" se houver inscrições à espera.
  const tab: SeparadorAdminParticipantes = isSeparadorAdminParticipantes(tabParam)
    ? tabParam
    : groups['por-validar'].length > 0
      ? 'por-validar'
      : 'inscritos'
  const query = params.get('q') ?? ''
  const filtered = pesquisarParticipantes(groups[tab], query)
  // Página inválida conta como a primeira.
  const page = paginar(filtered, Number(params.get('pagina')) || 1, POR_PAGINA_PARTICIPANTES)
  const pageList = paginasVisiveis(page.page, page.pages)

  const updateParams = (next: { separador?: SeparadorAdminParticipantes; q?: string; pagina?: number }) => {
    const merged = new URLSearchParams(params)
    if (next.separador) merged.set('separador', next.separador)
    // Só mexe na pesquisa quando ela muda; mudar de separador ou pesquisar volta à primeira página.
    if (next.q !== undefined) {
      if (next.q) merged.set('q', next.q)
      else merged.delete('q')
    }
    if (next.pagina && next.pagina > 1) merged.set('pagina', String(next.pagina))
    else merged.delete('pagina')
    setParams(merged, { replace: true })
  }

  // Sem limite de vagas mostra só o número de inscritos.
  const occupied = event.capacity === null ? `${event.registered ?? 0}` : `${event.registered ?? 0}/${event.capacity}`
  const summary =
    page.total === 0 ? 'Sem participantes' : `A mostrar ${page.from}–${page.to} de ${page.total}`

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/eventos">Eventos</Link>
          </li>
          <li>
            <Link to={adminEventPath(event.id)}>{event.title}</Link>
          </li>
          <li aria-current="page">Participantes</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Participantes</h1>
        <p className="user-form__subtitle">
          {joinMeta(event.title, formatDate(event.date), formatTime(event.date), `Vagas ocupadas: ${occupied}`)}
        </p>
      </header>

      <SearchField
        className="event-participants__search"
        label="Pesquisar participantes"
        placeholder="Pesquisar participantes…"
        value={query}
        onValueChange={(value) => updateParams({ q: value })}
      />

      <Tabs
        label="Participantes por estado"
        items={SEPARADORES_ADMIN_PARTICIPANTES.map((item) => ({ ...item, count: groups[item.value].length }))}
        value={tab}
        onChange={(value) => updateParams({ separador: value as SeparadorAdminParticipantes })}
      >
        <p className="sr-only" role="status">
          {filtered.length === 1 ? '1 participante encontrado' : `${filtered.length} participantes encontrados`}
        </p>
        <Table
          caption={`Participantes · ${SEPARADORES_ADMIN_PARTICIPANTES.find((item) => item.value === tab)?.label}`}
          columns={columns}
          rows={page.items}
          getRowKey={({ registration }) => registration.id}
          emptyMessage={query ? `Nenhum participante corresponde a “${query}”.` : EMPTY[tab]}
        />
        <div className="users__footer">
          <p className="users__muted users__summary">{summary}</p>
          {page.pages > 1 && (
            <nav className="users__pagination" aria-label="Paginação">
              <button
                type="button"
                className="users__page"
                disabled={page.page === 1}
                aria-label="Página anterior"
                onClick={() => updateParams({ pagina: page.page - 1 })}
              >
                <ChevronLeft size={14} strokeWidth={2.25} aria-hidden="true" />
              </button>
              {pageList.map((item, index) =>
                item === 'gap' ? (
                  <span key={`gap-${index}`} className="users__page users__page--gap" aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={['users__page', item === page.page ? 'is-current' : null].filter(Boolean).join(' ')}
                    aria-label={`Página ${item}`}
                    aria-current={item === page.page ? 'page' : undefined}
                    onClick={() => updateParams({ pagina: item })}
                  >
                    {item}
                  </button>
                ),
              )}
              <button
                type="button"
                className="users__page"
                disabled={page.page === page.pages}
                aria-label="Página seguinte"
                onClick={() => updateParams({ pagina: page.page + 1 })}
              >
                <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      </Tabs>
    </div>
  )
}

export default EventParticipantsPage
