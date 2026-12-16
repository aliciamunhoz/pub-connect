import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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
import { CANAIS, TITULO_MAX, dataEnvio, numero } from '../../data/notificacoesAdmin'
import { interestLabel } from '../../i18n/labels'
import { tc } from '../../i18n/translate'
import type { MessageKey, MessageVars } from '../../i18n/translate'
import {
  CAMPOS_NOTIFICACAO_ORG,
  FILTROS_INSCRITOS,
  TIPOS_NOTIFICACAO_ORG,
  alcanceOrg,
  destinosDoOrganizador,
  formularioParaDivulgar,
  paraNotificacaoOrg,
  resumoDaMensagem,
  validarNotificacaoOrg,
} from '../../data/notificacoesOrganizador'
import type { CampoNotificacaoOrg, FiltroInscritos, NotificacaoOrgForm } from '../../data/notificacoesOrganizador'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData, BroadcastChannel, User } from '../../types'
import '../../components/admin/UserForm.css'
import '../admin/NotificationsPage.css'

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoNotificacaoOrg) => `notificacao-org-${field}`

/** Escolhe o texto no singular ou no plural, no idioma atual. */
function plural(count: number, one: MessageKey, many: MessageKey, vars?: MessageVars) {
  // `{count}` recebe o número já formatado (ex.: "1.234" em português, "1,234" em inglês).
  return tc(count, one, many, { ...vars, count: numero(count) })
}

/**
 * Formulário de notificação do organizador para inscritos, membros ou interessados. Pode chegar pré-preenchido com `?evento=` para divulgar um evento.
 */
function CreateNotificationForm({ db, sender }: { db: AppData; sender: User }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { t } = useLanguage()
  const saved = useSavedSummary()
  const [params] = useSearchParams()
  const [form, setForm] = useState<NotificacaoOrgForm>(() => formularioParaDivulgar(db, sender, params.get('evento')))
  const [touched, setTouched] = useState<Partial<Record<CampoNotificacaoOrg, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const errors = validarNotificacaoOrg(form)
  const shown = (field: CampoNotificacaoOrg) => (touched[field] || submitted ? errors[field] : undefined)
  const update = <K extends keyof NotificacaoOrgForm>(key: K, value: NotificacaoOrgForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  const blur = (field: CampoNotificacaoOrg) => () => setTouched((current) => ({ ...current, [field]: true }))

  // Públicos possíveis: os grupos que gere, os inscritos dos seus eventos e os interessados.
  const destinations = destinosDoOrganizador(db, sender, form.filter)
  const destination = destinations.find((item) => item.value === form.recipients)
  const isGroup = destination?.kind === 'grupo'
  const isInterest = destination?.kind === 'interesse'
  // Quantas pessoas vão receber, atualizado a cada alteração.
  const reach = alcanceOrg(db, sender, form)
  const scheduled = form.when === 'agendar' && !!form.sendAt
  const channelLabel = CANAIS.find((item) => item.value === form.channel)?.label.toLowerCase() ?? ''
  const titleLength = form.title.trim().length
  // Nome mostrado como remetente.
  const source = sender.role === 'estudante' ? sender.name : sender.entity

  // Frase do público para o modal de confirmação.
  const audienceText = !destination
    ? plural(reach, 'envio.utilizadores.um', 'envio.utilizadores.varios')
    : isGroup
      ? plural(reach, 'envio.membros.um', 'envio.membros.varios', { name: destination.name })
      : isInterest
        ? plural(reach, 'envio.interessados.um', 'envio.interessados.varios', {
            interest: interestLabel(destination.interest ?? ''),
          })
        : plural(reach, 'envio.inscritos.um', 'envio.inscritos.varios', { name: destination.name })

  const review = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    const first = CAMPOS_NOTIFICACAO_ORG.find((field) => errors[field])
    if (first) {
      const target =
        first === 'type'
          ? document.querySelector<HTMLElement>('.notification-form__types button')
          : document.getElementById(fieldId(first))
      target?.focus()
      toast.info(t('envio.corrige'))
      return
    }
    // Não deixa enviar para um público vazio.
    if (reach === 0) {
      toast.info(t('envio.semDestinatariosFiltro'))
      return
    }
    // Tudo certo: pede confirmação antes de enviar.
    setConfirming(true)
  }

  const send = async () => {
    setBusy(true)
    try {
      const broadcast = await enviarNotificacao(sender.id, paraNotificacaoOrg(form))
      const count = plural(broadcast.recipients, 'envio.pessoas.um', 'envio.pessoas.varios')
      navigate('/organizador/notificacoes')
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

  const modalText = scheduled
    ? t('envio.modalAgendada', { date: dataEnvio(form.sendAt), audience: audienceText, channel: channelLabel })
    : t('envio.modalAgora', { audience: audienceText, channel: channelLabel })

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/organizador/notificacoes">{t('envio.notificacoes')}</Link>
          </li>
          <li aria-current="page">{t('envio.nova')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('envio.nova')}</h1>
        <p className="user-form__subtitle">{t('envio.subtituloOrg')}</p>
      </header>

      <div className="user-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="notificacao-org-conteudo">
          <form className="user-form__card" noValidate onSubmit={review}>
            <h2 id="notificacao-org-conteudo" className="user-form__card-title">
              {t('envio.conteudo')}
            </h2>
            <fieldset
              className="user-form__fieldset"
              aria-describedby={shown('type') ? 'notificacao-org-type-error' : undefined}
            >
              <legend className="user-form__legend">
                {t('envio.tipo')} <span aria-hidden="true">*</span>
              </legend>
              <div className="notification-form__types">
                {TIPOS_NOTIFICACAO_ORG.map((item) => (
                  <Chip key={item.value} active={form.type === item.value} onClick={() => update('type', item.value)}>
                    {item.label}
                  </Chip>
                ))}
              </div>
              {shown('type') && (
                <p id="notificacao-org-type-error" className="notification-form__error" role="alert">
                  {shown('type')}
                </p>
              )}
            </fieldset>
            <Input
              id={fieldId('title')}
              label={t('envio.titulo')}
              required
              placeholder={t('envio.tituloPlaceholderOrg')}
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
              placeholder={t('envio.mensagemPlaceholderOrg')}
              value={form.message}
              error={shown('message')}
              onChange={(event) => update('message', event.target.value)}
              onBlur={blur('message')}
            />
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('recipients')}
                label={t('envio.destinatarios')}
                required
                placeholder={destinations.length ? t('envio.escolheDestinatarios') : t('envio.semEventosGrupos')}
                options={destinations.map((item) => ({ value: item.value, label: item.label }))}
                value={form.recipients}
                error={shown('recipients')}
                onChange={(event) => update('recipients', event.target.value)}
                onBlur={blur('recipients')}
              />
              <Select
                id="notificacao-org-filtro"
                label={t('envio.filtrarPor')}
                disabled={isGroup || isInterest}
                options={
                  isGroup
                    ? [{ value: form.filter, label: t('envio.todosMembros') }]
                    : isInterest
                      ? [{ value: form.filter, label: t('envio.naoInscritos') }]
                      : FILTROS_INSCRITOS
                }
                value={form.filter}
                onChange={(event) => update('filter', event.target.value as FiltroInscritos)}
              />
            </div>
            <div className="user-form__row user-form__row--2">
              <Select
                id="notificacao-org-envio"
                label={t('envio.envio')}
                options={[
                  { value: 'agora', label: t('envio.agora') },
                  { value: 'agendar', label: t('envio.agendar') },
                ]}
                value={form.when}
                onChange={(event) => update('when', event.target.value === 'agendar' ? 'agendar' : 'agora')}
              />
              <Select
                id="notificacao-org-canal"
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
              <Link to="/organizador/notificacoes" className="btn btn--secondary btn--md">
                {t('envio.cancelar')}
              </Link>
              <Button type="submit" disabled={busy}>
                {form.when === 'agendar' ? t('envio.botaoAgendar') : t('envio.botaoEnviar')}
              </Button>
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="notificacao-org-previsualizacao">
          <h2 id="notificacao-org-previsualizacao" className="user-form__card-title">
            {t('envio.preVisualizacao')}
          </h2>
          <div className="notification-preview__item">
            <span className="notification-preview__source">
              {source} · {scheduled ? dataEnvio(form.sendAt) : t('envio.agoraMinusculo')}
            </span>
            <p className="notification-preview__title">{form.title.trim() || t('envio.tituloExemplo')}</p>
            <p className="notification-preview__message">
              {resumoDaMensagem(form.message) || t('envio.mensagemExemplo')}
            </p>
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

/** Página de nova notificação do organizador. */
function CreateNotificationPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('envio.nova'))
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">{t('comum.erroCarregar', { error })}</p>
  if (!db || !user) return <p className="user-form__muted">{t('comum.aCarregar')}</p>

  return <CreateNotificationForm db={db} sender={user} />
}

export default CreateNotificationPage
