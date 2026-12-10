import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import Input from '../../components/ui/Input'
import Table from '../../components/ui/Table'
import type { TableColumn } from '../../components/ui/Table'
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

/** Carga horária, ex.: "1 hora" ou "3 horas". */
function hoursLabel(hours: number) {
  // Vírgula decimal, ex.: "1,5 h".
  return hours === 1 ? '1 h' : `${String(hours).replace('.', ',')} h`
}

/** Escolha dos participantes presentes e da carga horária para emitir certificados. */
function IssueForm({ event, locationName, elegiveis, comCertificado, userId }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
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
      ? 'Erro: indica a carga horária em horas'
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
      toast.success(
        count === 1
          ? '1 certificado emitido. O estudante foi notificado.'
          : `${count} certificados emitidos. Os estudantes foram notificados.`,
      )
      // Volta às presenças, onde os certificados emitidos já aparecem.
      navigate(`${back}?separador=presencas`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível emitir os certificados.')
    } finally {
      setBusy(false)
    }
  }

  const columns: TableColumn<Participante>[] = [
    {
      key: 'selecionar',
      header: <span className="sr-only">Incluir</span>,
      width: 40,
      render: ({ registration, user }) => (
        <Checkbox
          checked={selectedIds.includes(registration.id)}
          aria-label={`Incluir ${user.name}`}
          onChange={(change) => toggle(registration.id, change.target.checked)}
        />
      ),
    },
    { key: 'nome', header: 'Nome', emphasis: true, render: ({ user }) => user.name },
    { key: 'curso', header: 'Curso', render: ({ user }) => cursoLabel(user) },
    { key: 'presenca', header: 'Presença', render: () => 'Presente' },
  ]

  return (
    <div className="certificates">
      <nav className="certificates__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/organizador/eventos">Os meus eventos</Link>
          </li>
          <li>
            <Link to={back}>{event.title}</Link>
          </li>
          <li aria-current="page">Emitir certificados</li>
        </ol>
      </nav>

      <header className="certificates__header">
        <div className="certificates__heading">
          <h1 className="certificates__title">Emitir certificados</h1>
          <p className="certificates__muted">
            {joinMeta(formatDate(event.date), formatTime(event.date), locationName)}
          </p>
        </div>
        <div className="certificates__actions">
          <Link to={back} className="btn btn--secondary btn--md">
            Cancelar
          </Link>
          <Button disabled={busy || selectedIds.length === 0} onClick={issue}>
            Emitir certificados ({selectedIds.length})
          </Button>
        </div>
      </header>

      <div className="certificates__layout">
        <Card as="section" aria-labelledby="certificados-destinatarios">
          <h2 id="certificados-destinatarios" className="certificates__card-title">
            Destinatários ({selectedIds.length})
          </h2>
          <p className="certificates__muted certificates__muted--sm">
            Só recebem certificado os participantes com presença confirmada.
          </p>
          <Table
            caption="Destinatários do certificado"
            columns={columns}
            rows={elegiveis}
            getRowKey={(row) => row.registration.id}
            emptyMessage={
              <>
                Ainda não há presenças por certificar.{' '}
                <Link to={`${back}?separador=presencas`}>Registar presenças</Link>
              </>
            }
          />
          {comCertificado.length > 0 && (
            <p className="certificates__muted certificates__muted--sm">
              Já emitidos: {comCertificado.map((row) => row.user.name).join(', ')}{' '}
              <Badge tone="accent">{comCertificado.length}</Badge>
            </p>
          )}
        </Card>

        <Card as="section" aria-labelledby="certificados-preview">
          <h2 id="certificados-preview" className="certificates__card-title">
            Pré-visualização do certificado
          </h2>
          <div className="certificates__preview" aria-hidden="true">
            <span className="certificates__seal">UPB</span>
            <span className="certificates__preview-heading">Certificado de participação</span>
            <span className="certificates__preview-text">Certifica-se que</span>
            <span className="certificates__preview-name">Nome do participante</span>
            <span className="certificates__preview-text">participou em</span>
            <span className="certificates__preview-event">{event.title}</span>
            <span className="certificates__preview-text">
              realizado a {formatLongDate(event.date)}
              {durationHours > 0 ? `, com a duração de ${hoursLabel(durationHours)}` : ''}.
            </span>
          </div>
          <dl className="certificates__facts">
            <div>
              <dt>Modelo</dt>
              <dd>Certificado de participação</dd>
            </div>
            <div>
              <dt>Emitido por</dt>
              <dd>{event.organizer}</dd>
            </div>
          </dl>
          <Input
            label="Carga horária (horas)"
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
  const user = db && sessionUser ? (db.users.find((item) => item.id === sessionUser.id) ?? sessionUser) : null
  const event = db && user ? eventoGerido(db, user, eventId) : null
  useDocumentTitle(event ? `Emitir certificados · ${event.title}` : 'Emitir certificados')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="certificates__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="certificates__muted">A carregar…</p>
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
