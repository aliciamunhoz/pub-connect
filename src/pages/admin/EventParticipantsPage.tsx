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
import { useLanguage } from '../../context/useLanguage'
import type { MessageKey, TranslateFn } from '../../i18n/translate'
import { formatDate, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import '../../components/admin/UserForm.css'
import './UsersPage.css'
import './EventParticipantsPage.css'

/** Colunas da tabela de participantes, com os cabeçalhos no idioma atual. */
const buildColumns = (t: TranslateFn): TableColumn<Participante>[] => [
  { key: 'nome', header: t('adminParticipantes.colNome'), emphasis: true, render: ({ user }) => user.name },
  { key: 'curso', header: t('adminParticipantes.colCurso'), render: ({ user }) => cursoCurto(user) },
  { key: 'ano', header: t('adminParticipantes.colAno'), render: ({ user }) => anoDe(user) },
  { key: 'email', header: t('adminParticipantes.colEmail'), render: ({ user }) => user.email },
  { key: 'inscricao', header: t('adminParticipantes.colInscricao'), render: ({ registration }) => formatDate(registration.registeredAt) },
  {
    key: 'estado',
    header: t('adminParticipantes.colEstado'),
    render: ({ registration }) => {
      const status = ESTADO_PARTICIPANTE[registration.status]
      return <Badge tone={status.tone}>{status.label}</Badge>
    },
  },
]

/** Mensagem de lista vazia em cada separador. */
const EMPTY: Record<SeparadorAdminParticipantes, MessageKey> = {
  inscritos: 'adminParticipantes.vazioInscritos',
  'por-validar': 'adminParticipantes.vazioPorValidar',
  'lista-espera': 'adminParticipantes.vazioEspera',
  cancelados: 'adminParticipantes.vazioCancelados',
}

/** Participantes de um evento para o administrador: separadores por estado, pesquisa e paginação. */
function EventParticipantsPage() {
  const { eventId = '' } = useParams()
  const { db, error } = useDb()
  const [params, setParams] = useSearchParams()
  const { t, tc } = useLanguage()
  const event = db?.events.find((item) => item.id === eventId) ?? null
  useDocumentTitle(event ? t('adminParticipantes.tituloDe', { title: event.title }) : t('adminParticipantes.doEvento'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db) return <p className="user-form__muted">{t('comum.aCarregar')}</p>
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
    page.total === 0
      ? t('adminParticipantes.semParticipantes')
      : t('listaUtilizadores.aMostrar', { from: page.from, to: page.to, total: page.total })

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/eventos">{t('adminEventos.titulo')}</Link>
          </li>
          <li>
            <Link to={adminEventPath(event.id)}>{event.title}</Link>
          </li>
          <li aria-current="page">{t('adminParticipantes.titulo')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('adminParticipantes.titulo')}</h1>
        <p className="user-form__subtitle">
          {joinMeta(event.title, formatDate(event.date), formatTime(event.date), t('adminParticipantes.vagasOcupadas', { occupied }))}
        </p>
      </header>

      <SearchField
        className="event-participants__search"
        label={t('adminParticipantes.pesquisar')}
        placeholder={t('adminParticipantes.pesquisarPlaceholder')}
        value={query}
        onValueChange={(value) => updateParams({ q: value })}
      />

      <Tabs
        label={t('adminParticipantes.porEstado')}
        items={SEPARADORES_ADMIN_PARTICIPANTES.map((item) => ({ ...item, count: groups[item.value].length }))}
        value={tab}
        onChange={(value) => updateParams({ separador: value as SeparadorAdminParticipantes })}
      >
        <p className="sr-only" role="status">
          {tc(filtered.length, 'adminParticipantes.encontrados.um', 'adminParticipantes.encontrados.varios')}
        </p>
        <Table
          caption={t('adminParticipantes.tituloDe', { title: SEPARADORES_ADMIN_PARTICIPANTES.find((item) => item.value === tab)?.label ?? '' })}
          columns={buildColumns(t)}
          rows={page.items}
          getRowKey={({ registration }) => registration.id}
          emptyMessage={query ? t('adminParticipantes.vazioPesquisa', { query }) : t(EMPTY[tab])}
        />
        <div className="users__footer">
          <p className="users__muted users__summary">{summary}</p>
          {page.pages > 1 && (
            <nav className="users__pagination" aria-label={t('listaUtilizadores.paginacao')}>
              <button
                type="button"
                className="users__page"
                disabled={page.page === 1}
                aria-label={t('listaUtilizadores.paginaAnterior')}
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
                    aria-label={t('listaUtilizadores.pagina', { page: item })}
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
                aria-label={t('listaUtilizadores.paginaSeguinte')}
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
