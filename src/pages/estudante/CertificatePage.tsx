import { Image } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { certificadoDe } from '../../data/participacoes'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, formatLongDate } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'
import './CertificatePage.css'

/** Certificado de participação, pronto a imprimir ou guardar em PDF. */
function CertificatePage() {
  const { registrationId = '' } = useParams()
  const toast = useToast()
  const { t, tc } = useLanguage()
  // Carga horária no idioma atual, ex.: "1 hora" ou "3 horas".
  const hoursLabel = (hours: number) => tc(hours, 'certificado.horas.um', 'certificado.horas.varios')
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()
  // Só encontra certificados do próprio utilizador; os de outros dão 404.
  const data = db && sessionUser ? certificadoDe(db, sessionUser.id, registrationId) : null
  useDocumentTitle(
    data
      ? t('certificado.tituloDe', { title: data.event.title })
      : db
        ? t('detalheEvento.naoEncontrada')
        : t('certificado.titulo'),
  )

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="certificate-page__muted">{t('certificado.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="certificate-page__muted">{t('comum.aCarregar')}</p>
  if (!data) return <NotFoundPage />

  const { event, certificate } = data
  const user = db.users.find((item) => item.id === sessionUser.id) ?? sessionUser
  const valid = certificate.status === 'valido'
  // Frase do certificado: estudantes com ano e curso; staff só com o nome.
  const who =
    user.role === 'estudante'
      ? t('certificado.estudanteDe', { year: user.year, course: user.course })
      : t('certificado.participouEm')
  const locationName = event.location ?? db.locations.find((item) => item.id === event.locationId)?.name
  const where = locationName ? t('certificado.no', { place: locationName }) : ''
  const duration = certificate.durationHours
    ? t('certificado.comDuracao', { hours: hoursLabel(certificate.durationHours) })
    : ''

  const download = () => {
    // Usa a impressão do browser ("Guardar como PDF"); o CSS de impressão mostra só o certificado.
    window.print()
    toast.success(t('certificado.descarregado'))
  }

  return (
    <div className="certificate-page">
      <nav className="certificate-page__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/estudante/participacoes?separador=certificados">{t('participacoes.titulo')}</Link>
          </li>
          <li aria-current="page">{t('certificado.titulo')}</li>
        </ol>
      </nav>

      <header className="certificate-page__header">
        <div className="certificate-page__heading">
          <h1 className="certificate-page__title">{t('certificado.participacao')}</h1>
          <p className="certificate-page__muted">{t('certificado.simulado')}</p>
        </div>
        <Button disabled={!valid} onClick={download}>
          {t('certificado.descarregar')}
        </Button>
      </header>

      <div className="certificate-page__layout">
        <article className="certificate" aria-label={t('certificado.participacaoEm', { title: event.title })}>
          {!valid && <p className="certificate__revoked">{t('certificado.revogado')}</p>}
          <span className="certificate__seal" aria-hidden="true">
            UPB
          </span>
          <h2 className="certificate__heading">{t('certificado.participacao')}</h2>
          <p className="certificate__text">{t('certificado.certificaSe')}</p>
          <p className="certificate__name">{user.name}</p>
          <p className="certificate__text">{who}</p>
          <p className="certificate__event">{event.title}</p>
          <p className="certificate__text">
            {t('certificado.realizado', { date: formatLongDate(event.date), where, duration })}
          </p>
          <div className="certificate__signatures">
            <div className="certificate__signature">
              <span className="certificate__line" aria-hidden="true" />
              <span>{t('certificado.organizacao')}</span>
            </div>
            <div className="certificate__signature">
              <span className="certificate__line" aria-hidden="true" />
              <span>{t('certificado.presidencia')}</span>
            </div>
          </div>
          <p className="certificate__code">{t('certificado.codigoVerificacao', { code: certificate.code })}</p>
        </article>

        <Card as="section" className="certificate-page__details" aria-labelledby="certificado-detalhes">
          <h2 id="certificado-detalhes" className="certificate-page__card-title">
            {t('certificado.detalhes')}
          </h2>
          <dl className="certificate-page__list">
            <div>
              <dt>{t('certificado.evento')}</dt>
              <dd>{event.title}</dd>
            </div>
            <div>
              <dt>{t('certificado.data')}</dt>
              <dd>{formatDate(event.date)}</dd>
            </div>
            <div>
              <dt>{t('certificado.duracao')}</dt>
              <dd>{certificate.durationHours ? hoursLabel(certificate.durationHours) : t('certificado.naoIndicada')}</dd>
            </div>
            <div>
              <dt>{t('certificado.estado')}</dt>
              <dd className={valid ? undefined : 'certificate-page__invalid'}>{valid ? t('certificado.valido') : t('participacoes.revogado')}</dd>
            </div>
          </dl>
          <div className="certificate-page__qr" aria-hidden="true">
            <Image size={28} strokeWidth={2} />
            <span>QR code</span>
          </div>
          <p className="certificate-page__small">{t('certificado.verificavel')}</p>
        </Card>
      </div>
    </div>
  )
}

export default CertificatePage
