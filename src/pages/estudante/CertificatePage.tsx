import { Image } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { certificadoDe } from '../../data/participacoes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatLongDate } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './CertificatePage.css'

/** Carga horária, ex.: "1 hora" ou "3 horas". */
function hoursLabel(hours: number) {
  return hours === 1 ? '1 hora' : `${hours} horas`
}

/** Certificado de participação, pronto a imprimir ou guardar em PDF. */
function CertificatePage() {
  const { registrationId = '' } = useParams()
  const toast = useToast()
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  // Só encontra certificados do próprio utilizador; os de outros dão 404.
  const data = db && sessionUser ? certificadoDe(db, sessionUser.id, registrationId) : null
  useDocumentTitle(data ? `Certificado · ${data.event.title}` : db ? 'Página não encontrada' : 'Certificado')

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="certificate-page__muted">Não foi possível carregar o certificado: {error}</p>
  if (!db || !sessionUser) return <p className="certificate-page__muted">A carregar…</p>
  if (!data) return <NotFoundPage />

  const { event, certificate } = data
  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  const valid = certificate.status === 'valido'
  // Frase do certificado: estudantes com ano e curso; staff só com o nome.
  const who =
    user.role === 'estudante' ? `estudante do ${user.year}.º ano de ${user.course}, participou em` : 'participou em'
  const locationName = event.location ?? db.locations.find((item) => item.id === event.locationId)?.name
  const where = locationName ? `, no ${locationName}` : ''
  const duration = certificate.durationHours ? `, com a duração de ${hoursLabel(certificate.durationHours)}` : ''

  const download = () => {
    // Usa a impressão do browser ("Guardar como PDF"); o CSS de impressão mostra só o certificado.
    window.print()
    toast.success('Certificado descarregado (PDF)')
  }

  return (
    <div className="certificate-page">
      <nav className="certificate-page__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/estudante/participacoes?separador=certificados">As minhas participações</Link>
          </li>
          <li aria-current="page">Certificado</li>
        </ol>
      </nav>

      <header className="certificate-page__header">
        <div className="certificate-page__heading">
          <h1 className="certificate-page__title">Certificado de participação</h1>
          <p className="certificate-page__muted">Documento simulado gerado pela plataforma</p>
        </div>
        <Button disabled={!valid} onClick={download}>
          Descarregar PDF
        </Button>
      </header>

      <div className="certificate-page__layout">
        <article className="certificate" aria-label={`Certificado de participação em ${event.title}`}>
          {!valid && <p className="certificate__revoked">Certificado revogado</p>}
          <span className="certificate__seal" aria-hidden="true">
            UPB
          </span>
          <h2 className="certificate__heading">Certificado de participação</h2>
          <p className="certificate__text">Certifica-se que</p>
          <p className="certificate__name">{user.name}</p>
          <p className="certificate__text">{who}</p>
          <p className="certificate__event">{event.title}</p>
          <p className="certificate__text">
            realizado a {formatLongDate(event.date)}
            {where}
            {duration}.
          </p>
          <div className="certificate__signatures">
            <div className="certificate__signature">
              <span className="certificate__line" aria-hidden="true" />
              <span>A Organização</span>
            </div>
            <div className="certificate__signature">
              <span className="certificate__line" aria-hidden="true" />
              <span>A Presidência da UPB</span>
            </div>
          </div>
          <p className="certificate__code">Código de verificação: {certificate.code}</p>
        </article>

        <Card as="section" className="certificate-page__details" aria-labelledby="certificado-detalhes">
          <h2 id="certificado-detalhes" className="certificate-page__card-title">
            Detalhes
          </h2>
          <dl className="certificate-page__list">
            <div>
              <dt>Evento</dt>
              <dd>{event.title}</dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd>{formatDate(event.date)}</dd>
            </div>
            <div>
              <dt>Duração</dt>
              <dd>{certificate.durationHours ? hoursLabel(certificate.durationHours) : 'Não indicada'}</dd>
            </div>
            <div>
              <dt>Estado</dt>
              <dd className={valid ? undefined : 'certificate-page__invalid'}>{valid ? 'Válido' : 'Revogado'}</dd>
            </div>
          </dl>
          <div className="certificate-page__qr" aria-hidden="true">
            <Image size={28} strokeWidth={2} />
            <span>QR code</span>
          </div>
          <p className="certificate-page__small">Verificável em upb.pt/certificados</p>
        </Card>
      </div>
    </div>
  )
}

export default CertificatePage
