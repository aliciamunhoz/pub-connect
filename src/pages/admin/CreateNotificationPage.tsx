import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoNotificacao } from '../../data/resumos'
import { enviarNotificacao } from '../../data/admin'
import {
  CAMPOS_NOTIFICACAO,
  CANAIS,
  DESTINATARIOS,
  TIPOS_NOTIFICACAO,
  TITULO_MAX,
  alcance,
  dataEnvio,
  formularioNotificacaoVazio,
  numero,
  opcoesFiltro,
  paraNovaNotificacao,
  validarNotificacao,
} from '../../data/notificacoesAdmin'
import { tc } from '../../i18n/translate'
import type { MessageKey } from '../../i18n/translate'
import type { CampoNotificacao, Destinatarios, NotificacaoForm } from '../../data/notificacoesAdmin'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData, BroadcastChannel, User } from '../../types'
import '../../components/admin/UserForm.css'
import './NotificationsPage.css'

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoNotificacao) => `notificacao-${field}`

/** Props do formulário. */
type FormProps = { db: AppData; admin: User }

/** Escolhe o texto no singular ou no plural, no idioma atual. */
function plural(count: number, one: MessageKey, many: MessageKey) {
  // `{count}` recebe o número já formatado (ex.: "1.234" em português, "1,234" em inglês).
  return tc(count, one, many, { count: numero(count) })
}

/**
 * Formulário de notificação em massa: tipo, destinatários, mensagem, canal e envio imediato ou agendado, com pré-visualização e alcance.
 */
function CreateNotificationForm({ db, admin }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const { t } = useLanguage()
  const saved = useSavedSummary()
  const [form, setForm] = useState<NotificacaoForm>(formularioNotificacaoVazio)
  const [touched, setTouched] = useState<Partial<Record<CampoNotificacao, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const errors = validarNotificacao(form)
  const shown = (field: CampoNotificacao) => (touched[field] || submitted ? errors[field] : undefined)
  const update = <K extends keyof NotificacaoForm>(key: K, value: NotificacaoForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  const blur = (field: CampoNotificacao) => () => setTouched((current) => ({ ...current, [field]: true }))

  // Opções do segundo filtro (curso, grupo, …) para o público escolhido.
  const filter = opcoesFiltro(db, form.recipients)
  // Quantas pessoas vão receber, atualizado a cada alteração.
  const reach = alcance(db, admin, form)
  const scheduled = form.when === 'agendar' && !!form.sendAt
  const channelLabel = CANAIS.find((item) => item.value === form.channel)?.label.toLowerCase() ?? ''
  const titleLength = form.title.trim().length

  const review = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    // Leva o foco ao primeiro campo com erro; o tipo é um grupo de botões, sem id próprio.
    const first = CAMPOS_NOTIFICACAO.find((field) => errors[field])
    if (first) {
      const target = first === 'type' ? document.querySelector<HTMLElement>('.notification-form__types button') : document.getElementById(fieldId(first))
      target?.focus()
      toast.info(t('envio.corrige'))
      return
    }
    // Não deixa enviar para um público vazio.
    if (reach === 0) {
      toast.info(t('envio.semDestinatarios'))
      return
    }
    // Tudo certo: pede confirmação antes de enviar.
    setConfirming(true)
  }

  const send = async () => {
    setBusy(true)
    try {
      const broadcast = await enviarNotificacao(admin.id, paraNovaNotificacao(form))
      const count = plural(broadcast.recipients, 'envio.utilizadores.um', 'envio.utilizadores.varios')
      // Agendadas abrem no separador das agendadas.
      navigate(broadcast.status === 'agendada' ? '/admin/notificacoes?separador=agendadas' : '/admin/notificacoes')
      saved.show({
        title: broadcast.status === 'agendada' ? t('envio.agendada') : t('envio.enviada'),
        description:
          broadcast.status === 'agendada'
            ? t('envio.vaiSerEnviada', { date: dataEnvio(broadcast.sendAt), count })
            : t('envio.enviadaA', { count }),
        summary: resumoNotificacao(broadcast),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('envio.erroEnviar'))
      setBusy(false)
      setConfirming(false)
    }
  }

  // Quando o filtro é opcional, acrescenta "Sem filtro".
  const filterOptions = filter.required ? filter.options : [{ value: '', label: t('envio.semFiltro') }, ...filter.options]
  const modalText = scheduled
    ? t('envio.modalAgendadaAdmin', { date: dataEnvio(form.sendAt), audience: plural(reach, 'envio.utilizadores.um', 'envio.utilizadores.varios'), channel: channelLabel })
    : t('envio.modalAgora', { audience: plural(reach, 'envio.utilizadores.um', 'envio.utilizadores.varios'), channel: channelLabel })

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/notificacoes">{t('envio.notificacoes')}</Link>
          </li>
          <li aria-current="page">{t('envio.nova')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('envio.nova')}</h1>
        <p className="user-form__subtitle">{t('envio.subtituloAdmin')}</p>
      </header>

      <div className="user-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="notificacao-conteudo">
          <form className="user-form__card" noValidate onSubmit={review}>
            <h2 id="notificacao-conteudo" className="user-form__card-title">
              {t('envio.conteudo')}
            </h2>
            <fieldset className="user-form__fieldset" aria-describedby={shown('type') ? 'notificacao-type-error' : undefined}>
              <legend className="user-form__legend">
                {t('envio.tipo')} <span aria-hidden="true">*</span>
              </legend>
              <div className="notification-form__types">
                {TIPOS_NOTIFICACAO.map((item) => (
                  <Chip key={item.value} active={form.type === item.value} onClick={() => update('type', item.value)}>
                    {item.label}
                  </Chip>
                ))}
              </div>
              {shown('type') && (
                <p id="notificacao-type-error" className="notification-form__error" role="alert">
                  {shown('type')}
                </p>
              )}
            </fieldset>
            <Input
              id={fieldId('title')}
              label={t('envio.titulo')}
              required
              placeholder={t('envio.tituloPlaceholderAdmin')}
              maxLength={TITULO_MAX + 20}
              value={form.title}
              error={shown('title')}
              onChange={(event) => update('title', event.target.value)}
              onBlur={blur('title')}
            />
            <p
              className={`notification-form__counter${titleLength > TITULO_MAX ? ' notification-form__counter--over' : ''}`}
              aria-live="polite"
            >
              {t('envio.caracteres', { count: titleLength, max: TITULO_MAX })}
            </p>
            <Textarea
              id={fieldId('message')}
              label={t('envio.mensagem')}
              required
              rows={4}
              placeholder={t('envio.mensagemPlaceholderAdmin')}
              value={form.message}
              error={shown('message')}
              onChange={(event) => update('message', event.target.value)}
              onBlur={blur('message')}
            />
            <div className="user-form__row user-form__row--2">
              <Select
                id="notificacao-destinatarios"
                label={t('envio.destinatarios')}
                required
                options={DESTINATARIOS}
                value={form.recipients}
                onChange={(event) =>
                  setForm((current) => ({ ...current, recipients: event.target.value as Destinatarios, filter: '' }))
                }
              />
              <Select
                id={fieldId('filter')}
                label={filter.label}
                required={filter.required}
                placeholder={filter.required ? filter.placeholder : undefined}
                options={filterOptions}
                value={form.filter}
                error={shown('filter')}
                onChange={(event) => update('filter', event.target.value)}
                onBlur={blur('filter')}
              />
            </div>
            <div className="user-form__row user-form__row--2">
              <Select
                id="notificacao-envio"
                label={t('envio.envio')}
                options={[
                  { value: 'agora', label: t('envio.agora') },
                  { value: 'agendar', label: t('envio.agendar') },
                ]}
                value={form.when}
                onChange={(event) => update('when', event.target.value === 'agendar' ? 'agendar' : 'agora')}
              />
              <Select
                id="notificacao-canal"
                label={t('envio.canal')}
                options={CANAIS}
                value={form.channel}
                onChange={(event) => update('channel', event.target.value as BroadcastChannel)}
              />
            </div>
            {form.when === 'agendar' && (
              <Input
                id={fieldId('sendAt')}
                type="datetime-local"
                label={t('envio.dataHora')}
                required
                value={form.sendAt}
                error={shown('sendAt')}
                onChange={(event) => update('sendAt', event.target.value)}
                onBlur={blur('sendAt')}
              />
            )}
            <div className="user-form__actions">
              <Link to="/admin/notificacoes" className="btn btn--secondary btn--md">
                {t('envio.cancelar')}
              </Link>
              <Button type="submit" disabled={busy}>
                {form.when === 'agendar' ? t('envio.botaoAgendar') : t('envio.botaoEnviar')}
              </Button>
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="notificacao-previsualizacao">
          <h2 id="notificacao-previsualizacao" className="user-form__card-title">
            {t('envio.preVisualizacao')}
          </h2>
          <div className="notification-preview__item">
            <span className="notification-preview__source">
              UPB Connect · {scheduled ? dataEnvio(form.sendAt) : t('envio.agoraMinusculo')}
            </span>
            <p className="notification-preview__title">{form.title.trim() || t('envio.tituloExemplo')}</p>
            <p className="notification-preview__message">{form.message.trim() || t('envio.mensagemExemplo')}</p>
          </div>
          <p className="notification-preview__reach" aria-live="polite">
            {t('envio.alcance', { count: plural(reach, 'envio.utilizadores.um', 'envio.utilizadores.varios') })}
          </p>
        </Card>
      </div>

      <Modal
        open={confirming}
        onClose={() => !busy && setConfirming(false)}
        icon="!"
        title={scheduled ? t('envio.confirmarAgendamento') : t('envio.confirmarEnvio')}
        description={modalText}
        actions={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
              {t('envio.rever')}
            </Button>
            <Button disabled={busy} onClick={send}>
              {scheduled ? t('envio.confirmarAgendar') : t('envio.confirmarEnviar')}
            </Button>
          </>
        }
      />
    </div>
  )
}

/** Página de nova notificação do administrador. */
function CreateNotificationPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('envio.nova'))
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  return <CreateNotificationForm db={db} admin={user} />
}

export default CreateNotificationPage
