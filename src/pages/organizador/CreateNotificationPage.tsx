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
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoNotificacao } from '../../data/resumos'
import { enviarNotificacao } from '../../data/admin'
import { CANAIS, TITULO_MAX, dataEnvio, numero } from '../../data/notificacoesAdmin'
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

/** Escolhe o texto no singular ou no plural. */
function plural(count: number, one: string, many: string) {
  // `{n}` é substituído pelo número formatado.
  return count === 1 ? one : many.replace('{n}', numero(count))
}

/**
 * Formulário de notificação do organizador para inscritos, membros ou interessados. Pode chegar pré-preenchido com `?evento=` para divulgar um evento.
 */
function CreateNotificationForm({ db, sender }: { db: AppData; sender: User }) {
  const navigate = useNavigate()
  const toast = useToast()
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
    ? plural(reach, '1 utilizador', '{n} utilizadores')
    : isGroup
      ? `${plural(reach, '1 membro', 'os {n} membros')} de ${destination.name}`
      : isInterest
        ? plural(
            reach,
            `1 estudante com interesse em ${destination.interest} que ainda não está inscrito`,
            `os {n} estudantes com interesse em ${destination.interest} que ainda não estão inscritos`,
          )
        : `${plural(reach, '1 inscrito', 'os {n} inscritos')} em ${destination.name}`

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
      toast.info('Corrige os campos assinalados antes de enviar.')
      return
    }
    // Não deixa enviar para um público vazio.
    if (reach === 0) {
      toast.info('Não há destinatários com este filtro. Escolhe outro público.')
      return
    }
    // Tudo certo: pede confirmação antes de enviar.
    setConfirming(true)
  }

  const send = async () => {
    setBusy(true)
    try {
      const broadcast = await enviarNotificacao(sender.id, paraNotificacaoOrg(form))
      const count = plural(broadcast.recipients, '1 pessoa', '{n} pessoas')
      navigate('/organizador/notificacoes')
      saved.show({
        title: broadcast.status === 'agendada' ? 'Notificação agendada' : 'Notificação enviada',
        description:
          broadcast.status === 'agendada'
            ? `Vai ser enviada a ${dataEnvio(broadcast.sendAt)} para ${count}.`
            : `Enviada a ${count}.`,
        summary: resumoNotificacao(broadcast),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível enviar a notificação.')
      setBusy(false)
      setConfirming(false)
    }
  }

  const modalText = scheduled
    ? `Esta notificação será enviada a ${dataEnvio(form.sendAt)} para ${audienceText} (${channelLabel}).`
    : `Esta notificação será enviada agora para ${audienceText} (${channelLabel}). Depois de enviada, não pode ser anulada.`

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/organizador/notificacoes">Notificações</Link>
          </li>
          <li aria-current="page">Nova notificação</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Nova notificação</h1>
        <p className="user-form__subtitle">Avisos para os inscritos nos teus eventos e membros dos teus grupos</p>
      </header>

      <div className="user-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="notificacao-org-conteudo">
          <form className="user-form__card" noValidate onSubmit={review}>
            <h2 id="notificacao-org-conteudo" className="user-form__card-title">
              Conteúdo
            </h2>
            <fieldset
              className="user-form__fieldset"
              aria-describedby={shown('type') ? 'notificacao-org-type-error' : undefined}
            >
              <legend className="user-form__legend">
                Tipo <span aria-hidden="true">*</span>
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
              label="Título"
              required
              placeholder="Ex.: Lembrete: o workshop é amanhã às 14:00"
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
              {titleLength}/{TITULO_MAX} caracteres
            </p>
            <Textarea
              id={fieldId('message')}
              label="Mensagem"
              required
              rows={4}
              placeholder="Escreve a mensagem que os destinatários vão receber…"
              value={form.message}
              error={shown('message')}
              onChange={(event) => update('message', event.target.value)}
              onBlur={blur('message')}
            />
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('recipients')}
                label="Destinatários"
                required
                placeholder={destinations.length ? 'Escolhe os destinatários' : 'Sem eventos ou grupos ativos'}
                options={destinations.map((item) => ({ value: item.value, label: item.label }))}
                value={form.recipients}
                error={shown('recipients')}
                onChange={(event) => update('recipients', event.target.value)}
                onBlur={blur('recipients')}
              />
              <Select
                id="notificacao-org-filtro"
                label="Filtrar por"
                disabled={isGroup || isInterest}
                options={
                  isGroup
                    ? [{ value: form.filter, label: 'Todos os membros' }]
                    : isInterest
                      ? [{ value: form.filter, label: 'Ainda não inscritos' }]
                      : FILTROS_INSCRITOS
                }
                value={form.filter}
                onChange={(event) => update('filter', event.target.value as FiltroInscritos)}
              />
            </div>
            <div className="user-form__row user-form__row--2">
              <Select
                id="notificacao-org-envio"
                label="Envio"
                options={[
                  { value: 'agora', label: 'Agora' },
                  { value: 'agendar', label: 'Agendar' },
                ]}
                value={form.when}
                onChange={(event) => update('when', event.target.value === 'agendar' ? 'agendar' : 'agora')}
              />
              <Select
                id="notificacao-org-canal"
                label="Canal"
                options={CANAIS}
                value={form.channel}
                onChange={(event) => update('channel', event.target.value as BroadcastChannel)}
              />
            </div>
            {form.when === 'agendar' && (
              <Input
                id={fieldId('sendAt')}
                type="datetime-local"
                label="Data e hora do envio"
                required
                value={form.sendAt}
                error={shown('sendAt')}
                onChange={(event) => update('sendAt', event.target.value)}
                onBlur={blur('sendAt')}
              />
            )}
            <div className="user-form__actions">
              <Link to="/organizador/notificacoes" className="btn btn--secondary btn--md">
                Cancelar
              </Link>
              <Button type="submit" disabled={busy}>
                {form.when === 'agendar' ? 'Agendar notificação' : 'Enviar notificação'}
              </Button>
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card" aria-labelledby="notificacao-org-previsualizacao">
          <h2 id="notificacao-org-previsualizacao" className="user-form__card-title">
            Pré-visualização
          </h2>
          <div className="notification-preview__item">
            <span className="notification-preview__source">
              {source} · {scheduled ? dataEnvio(form.sendAt) : 'agora'}
            </span>
            <p className="notification-preview__title">{form.title.trim() || 'Título da notificação'}</p>
            <p className="notification-preview__message">
              {resumoDaMensagem(form.message) || 'A mensagem aparece aqui.'}
            </p>
          </div>
          <p className="notification-preview__reach" aria-live="polite">
            Alcance estimado: {plural(reach, '1 utilizador', '{n} utilizadores')}
          </p>
        </Card>
      </div>

      <Modal
        open={confirming}
        onClose={() => !busy && setConfirming(false)}
        icon="!"
        title={scheduled ? 'Confirmar agendamento?' : 'Confirmar envio?'}
        description={modalText}
        actions={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
              Rever
            </Button>
            <Button disabled={busy} onClick={send}>
              {scheduled ? 'Confirmar e agendar' : 'Confirmar e enviar'}
            </Button>
          </>
        }
      />
    </div>
  )
}

/** Página de nova notificação do organizador. */
function CreateNotificationPage() {
  useDocumentTitle('Nova notificação')
  const { user } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  return <CreateNotificationForm db={db} sender={user} />
}

export default CreateNotificationPage
