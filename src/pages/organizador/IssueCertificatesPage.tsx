import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { eventLocationName } from '../../data/agenda'
import { emitirCertificados } from '../../data/organizador'
import {
  cursoLabel,
  eventoGerido,
  horasDoEvento,
  participantesDoEvento,
  presencasDoEvento,
} from '../../data/participantes'
import type { Participante } from '../../data/participantes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { organizerManagePath } from '../../routeTable'
import type { AcademicEvent } from '../../types'
import { getCurrentLanguage } from '../../i18n/translate'
import { formatDate, formatLongDate, formatTime, joinMeta } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './IssueCertificatesPage.css'

/** Props do formulário de emissão. */
type FormProps = {
  event: AcademicEvent
  locationName: string
  elegiveis: Participante[]
  comCertificado: Participante[]
  userId: string
}

/** Carga horária curta, ex.: "1 h" ou "1,5 h" (vírgula decimal só em português). */
function hoursLabel(hours: number) {
  return getCurrentLanguage() === 'pt' ? `${String(hours).replace('.', ',')} h` : `${hours} h`
}

/** Escolha dos participantes presentes e da carga horária para emitir certificados. */
function IssueForm({ event, locationName, elegiveis, comCertificado, userId }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const { t, tc } = useLanguage()
  const [excluded, setExcluded] = useState<string[]>([])
  const [hours, setHours] = useState(() => String(horasDoEvento(event) ?? ''))
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const back = organizerManagePath(event.id, 'participantes')
  // Todos os elegíveis vêm selecionados; guarda-se só quem foi desmarcado.
  const selectedIds = elegiveis.map((row) => row.registration.id).filter((id) => !excluded.includes(id))
  // Aceita vírgula ou ponto como separador decimal.
  const durationHours = Number(hours.replace(',', '.'))
  const hoursError =
    tried && (!hours.trim() || !Number.isFinite(durationHours) || durationHours <= 0)
      ? t('emitir.erroHoras')
      : undefined

  const toggle = (id: string, checked: boolean) =>
    setExcluded((current) => (checked ? current.filter((item) => item !== id) : [...current, id]))

  const issue = async () => {
    setTried(true)
    // A carga horária é obrigatória e tem de ser positiva.
    if (!hours.trim() || !Number.isFinite(durationHours) || durationHours <= 0) return
    setBusy(true)
    try {
      const count = await emitirCertificados(userId, event.id, selectedIds, durationHours)
      toast.success(tc(count, 'emitir.emitidos.um', 'emitir.emitidos.varios'))
      // Volta às presenças, onde os certificados emitidos já aparecem.
      navigate(`${back}?separador=presencas`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('emitir.erro'))
    } finally {
      setBusy(false)
    }
  }

  const columns: TableColumn<Participante>[] = [
    {
      key: 'selecionar',
      header: <span className="sr-only">{t('emitir.incluir')}</span>,
      width: 40,
      render: ({ registration, user }) => (
        <Checkbox
          checked={selectedIds.includes(registration.id)}
          aria-label={t('emitir.incluirNome', { name: user.name })}
          onChange={(change) => toggle(registration.id, change.target.checked)}
        />
      ),
    },
    { key: 'nome', header: t('emitir.nome'), emphasis: true, render: ({ user }) => user.name },
    { key: 'curso', header: t('emitir.curso'), render: ({ user }) => cursoLabel(user) },
    { key: 'presenca', header: t('emitir.presenca'), render: () => t('emitir.presente') },
  ]

  return (
    <div className="certificates">
      <nav className="certificates__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/organizador/eventos">{t('emitir.meusEventos')}</Link>
          </li>
          <li>
            <Link to={back}>{event.title}</Link>
          </li>
          <li aria-current="page">{t('emitir.titulo')}</li>
        </ol>
      </nav>

      <header className="certificates__header">
        <div className="certificates__heading">
          <h1 className="certificates__title">{t('emitir.titulo')}</h1>
          <p className="certificates__muted">
            {joinMeta(formatDate(event.date), formatTime(event.date), locationName)}
          </p>
        </div>
        <div className="certificates__actions">
          <Link to={back} className="btn btn--secondary btn--md">
            {t('emitir.cancelar')}
          </Link>
          <Button disabled={busy || selectedIds.length === 0} onClick={issue}>
            {t('emitir.botao', { count: selectedIds.length })}
          </Button>
        </div>
      </header>

      <div className="certificates__layout">
        <Card as="section" aria-labelledby="certificados-destinatarios">
          <h2 id="certificados-destinatarios" className="certificates__card-title">
            {t('emitir.destinatarios', { count: selectedIds.length })}
          </h2>
          <p className="certificates__muted certificates__muted--sm">
            {t('emitir.soPresentes')}
          </p>
          <Table
            caption={t('emitir.tabela')}
            columns={columns}
            rows={elegiveis}
            getRowKey={(row) => row.registration.id}
            emptyMessage={
              <>
                {t('emitir.semPresencas')} <Link to={`${back}?separador=presencas`}>{t('emitir.registarPresencas')}</Link>
              </>
            }
          />
          {comCertificado.length > 0 && (
            <p className="certificates__muted certificates__muted--sm">
              {t('emitir.jaEmitidos', { names: comCertificado.map((row) => row.user.name).join(', ') })}{' '}
              <Badge tone="accent">{comCertificado.length}</Badge>
            </p>
          )}
        </Card>

        <Card as="section" aria-labelledby="certificados-preview">
          <h2 id="certificados-preview" className="certificates__card-title">
            {t('emitir.preVisualizacao')}
          </h2>
          <div className="certificates__preview" aria-hidden="true">
            <span className="certificates__seal">UPB</span>
            <span className="certificates__preview-heading">{t('certificado.participacao')}</span>
            <span className="certificates__preview-text">{t('certificado.certificaSe')}</span>
            <span className="certificates__preview-name">{t('emitir.nomeParticipante')}</span>
            <span className="certificates__preview-text">{t('certificado.participouEm')}</span>
            <span className="certificates__preview-event">{event.title}</span>
            <span className="certificates__preview-text">
              {t('certificado.realizado', {
                date: formatLongDate(event.date),
                where: '',
                duration: durationHours > 0 ? t('certificado.comDuracao', { hours: hoursLabel(durationHours) }) : '',
              })}
            </span>
          </div>
          <dl className="certificates__facts">
            <div>
              <dt>{t('emitir.modelo')}</dt>
              <dd>{t('certificado.participacao')}</dd>
            </div>
            <div>
              <dt>{t('emitir.emitidoPor')}</dt>
              <dd>{event.organizer}</dd>
            </div>
          </dl>
          <Input
            label={t('emitir.cargaHoraria')}
            required
            type="number"
            inputMode="decimal"
            min={0.5}
            step={0.5}
            value={hours}
            error={hoursError}
            onChange={(change) => setHours(change.target.value)}
          />
        </Card>
      </div>
    </div>
  )
}

/** Página de emissão de certificados de um evento. */
function IssueCertificatesPage() {
  const { eventId = '' } = useParams()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  const { t } = useLanguage()
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const event = db && user ? eventoGerido(db, user, eventId) : null
  useDocumentTitle(event ? t('emitir.tituloDe', { title: event.title }) : t('emitir.titulo'))

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="certificates__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="certificates__muted">{t('comum.aCarregar')}</p>
  // Só eventos geridos pelo utilizador e com certificado têm esta página.
  if (!event || !event.certificate) return <NotFoundPage />

  const { confirmados } = participantesDoEvento(db, event.id)
  // Elegíveis: confirmados com presença e ainda sem certificado.
  const { elegiveis, comCertificado } = presencasDoEvento(confirmados)

  return (
    <IssueForm
      key={event.id}
      event={event}
      locationName={eventLocationName(db, event)}
      elegiveis={elegiveis}
      comCertificado={comCertificado}
      userId={user.id}
    />
  )
}

export default IssueCertificatesPage
