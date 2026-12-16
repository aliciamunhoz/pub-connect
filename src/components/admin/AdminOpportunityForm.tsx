import { useState } from 'react'
import type { FormEvent } from 'react'
import { Briefcase } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Checkbox from '../ui/Checkbox'
import Chip from '../ui/Chip'
import Input from '../ui/Input'
import Modal from '../ui/Modal'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import { useLanguage } from '../../context/useLanguage'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoOportunidade } from '../../data/resumos'
import { publicarOportunidade } from '../../data/admin'
import {
  CAMPOS_OPORTUNIDADE,
  PUBLICO_ALVO,
  TIPOS_OPORTUNIDADE,
  alternarPublico,
  formularioDaOportunidade,
  formularioOportunidadeVazio,
  interessadosEm,
  paraNovaOportunidade,
  validarOportunidade,
} from '../../data/formularioOportunidade'
import type { CampoOportunidade, OportunidadeForm } from '../../data/formularioOportunidade'
import { interessesDisponiveis } from '../../data/formularioUtilizador'
import { OPPORTUNITY_TYPE_TONE } from '../../data/oportunidades'
import { destinatariosDaEdicao, editarOportunidade } from '../../data/oportunidadesAdmin'
import { audienceLabel, interestLabel, opportunityTypeLabel } from '../../i18n/labels'
import type { AppData, Opportunity, OpportunityType, User } from '../../types'
import { formatDate, formatNumber } from '../../utils/format'
import { OPPORTUNITY_TYPE_LABELS } from '../../data/utils'
import './UserForm.css'
import '../../pages/estudante/OpportunitiesPage.css'
import '../../pages/admin/CreateOpportunityPage.css'

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoOportunidade) => `oportunidade-${field}`

/** Sem `opportunity` o formulário cria uma oportunidade; com ela, edita-a. */
export type AdminOpportunityFormProps = { db: AppData; admin: User; opportunity?: Opportunity }

/** Pré-visualização do cartão da oportunidade. */
function OpportunityPreview({ form }: { form: OportunidadeForm }) {
  const { t } = useLanguage()
  // Textos de exemplo enquanto os campos estão vazios.
  const meta = [
    form.entity.trim() || t('formOportunidade.entidadeExemplo'),
    form.deadline
      ? t('formOportunidade.candidaturasAte', { date: formatDate(form.deadline) })
      : t('formOportunidade.prazoPorDefinir'),
  ].join(' · ')

  return (
    <Card as="article" className="opportunity-card opportunity-preview__card">
      <span className="opportunity-card__icon" aria-hidden="true">
        <Briefcase size={24} strokeWidth={2} />
      </span>
      <div className="opportunity-card__body">
        <Chip
          tone={form.type ? OPPORTUNITY_TYPE_TONE[form.type] : 'neutral'}
          className="opportunity-card__type"
        >
          {form.type
            ? opportunityTypeLabel({ type: form.type, typeLabel: OPPORTUNITY_TYPE_LABELS[form.type] })
            : t('formOportunidade.tipo')}
        </Chip>
        <h3 className="opportunity-card__title">{form.title.trim() || t('formOportunidade.tituloExemplo')}</h3>
        <p className="opportunity-card__meta">{meta}</p>
      </div>
    </Card>
  )
}

/** Formulário de criação/edição de oportunidade do administrador. No fim abre o resumo do que foi gravado. */
function AdminOpportunityForm({ db, admin, opportunity }: AdminOpportunityFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const { t, tc } = useLanguage()
  const saved = useSavedSummary()
  const editing = !!opportunity
  const [form, setForm] = useState<OportunidadeForm>(() =>
    opportunity ? formularioDaOportunidade(opportunity) : formularioOportunidadeVazio(),
  )
  const [confirming, setConfirming] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<CampoOportunidade, boolean>>>({})
  const [submitted, setSubmitted] = useState<'publicar' | 'rascunho' | null>(null)
  const [busy, setBusy] = useState(false)
  const [interestOptions] = useState(() => interessesDisponiveis(db))

  const draft = opportunity?.status === 'rascunho'
  // O prazo original é aceite mesmo que já tenha passado, para poder editar o resto.
  const errors = validarOportunidade(form, submitted === 'rascunho' || draft, opportunity?.deadline)
  const shown = (field: CampoOportunidade) => (touched[field] || submitted ? errors[field] : undefined)
  const update = <K extends keyof OportunidadeForm>(key: K, value: OportunidadeForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  const blur = (field: CampoOportunidade) => () => setTouched((current) => ({ ...current, [field]: true }))
  // Estudantes com o interesse escolhido, que podem ser avisados.
  const audienceCount = interessadosEm(db, form.interest)
  // Na edição: quantas pessoas vão ser avisadas ao gravar (o mesmo cálculo que a gravação usa).
  const recipients = opportunity ? destinatariosDaEdicao(db, opportunity, form) : null
  const recipientCount = recipients ? recipients.seguidores.size + recipients.interessados.length : 0

  const save = async (rascunho: boolean) => {
    setSubmitted(rascunho ? 'rascunho' : 'publicar')
    const current = validarOportunidade(form, rascunho)
    const first = CAMPOS_OPORTUNIDADE.find((field) => current[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info(rascunho ? t('formOportunidade.preencheRascunho') : t('formOportunidade.corrigePublicar'))
      return
    }
    setBusy(true)
    try {
      // Publica (ou guarda em rascunho) e abre a lista filtrada pelo título.
      const { opportunity, notified } = await publicarOportunidade(admin.id, paraNovaOportunidade(form, rascunho))
      navigate(`/admin/oportunidades?q=${encodeURIComponent(opportunity.title)}`)
      saved.show({
        title: rascunho ? t('formOportunidade.rascunhoGuardado') : t('formOportunidade.publicada'),
        description: rascunho
          ? t('formOportunidade.ficaRascunhos')
          : notified > 0
            ? `${t('formOportunidade.jaNoCentro')} ${tc(notified, 'formOportunidade.avisados.um', 'formOportunidade.avisados.varios', { count: formatNumber(notified) })}`
            : t('formOportunidade.jaNoCentro'),
        summary: resumoOportunidade(opportunity),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('formOportunidade.erroGuardar'))
      setBusy(false)
    }
  }

  const requestSave = () => {
    setSubmitted('publicar')
    const first = CAMPOS_OPORTUNIDADE.find((field) => errors[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info(t('formOportunidade.corrigeGuardar'))
      return
    }
    // Na edição, pede confirmação antes de gravar (os interessados podem ser avisados).
    setConfirming(true)
  }

  const saveChanges = async () => {
    if (!opportunity) return
    setBusy(true)
    try {
      const result = await editarOportunidade(admin.id, opportunity.id, form)
      const parts = [result.opportunity.title]
      // Total avisado: quem já a seguia mais os interessados novos.
      const avisados = result.alerted + result.notified
      if (avisados > 0) {
        parts.push(
          tc(avisados, 'formOportunidade.interessadosAvisados.um', 'formOportunidade.interessadosAvisados.varios', {
            count: formatNumber(avisados),
          }),
        )
      }
      navigate(`/admin/oportunidades?q=${encodeURIComponent(result.opportunity.title)}`)
      saved.show({
        title: t('formOportunidade.alteracoesGuardadas'),
        description: parts.join(' · '),
        before: resumoOportunidade(opportunity),
        summary: resumoOportunidade(result.opportunity),
      })
    } catch (err) {
      setConfirming(false)
      toast.info(err instanceof Error ? err.message : t('formOportunidade.erroAlteracoes'))
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (editing) requestSave()
    else save(false)
  }

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>
            <Link to="/admin/oportunidades">{t('menu.oportunidades')}</Link>
          </li>
          {opportunity && <li>{opportunity.title}</li>}
          <li aria-current="page">{editing ? t('adminOportunidades.editar') : t('formOportunidade.publicar')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{editing ? t('formOportunidade.tituloEditar') : t('formOportunidade.tituloPublicar')}</h1>
        <p className="user-form__subtitle">
          {opportunity
            ? opportunity.status === 'ativa'
              ? t('formOportunidade.subtituloAtiva', { count: formatNumber(opportunity.interested) })
              : t('formOportunidade.subtituloGuardadas')
            : t('formOportunidade.subtituloNova')}
        </p>
      </header>

      <div className="user-form__layout opportunity-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="oportunidade-detalhes">
          <form className="user-form__card" noValidate onSubmit={submit}>
            <h2 id="oportunidade-detalhes" className="user-form__card-title">
              {t('formOportunidade.detalhes')}
            </h2>
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('type')}
                label={t('formOportunidade.tipo')}
                required
                placeholder={t('formOportunidade.escolheTipo')}
                options={TIPOS_OPORTUNIDADE}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as OpportunityType)}
                onBlur={blur('type')}
              />
              <Input
                id={fieldId('entity')}
                label={t('formOportunidade.entidade')}
                required
                placeholder={t('formOportunidade.entidadePlaceholder')}
                value={form.entity}
                error={shown('entity')}
                onChange={(event) => update('entity', event.target.value)}
                onBlur={blur('entity')}
              />
            </div>
            <Input
              id={fieldId('title')}
              label={t('formOportunidade.tituloArea')}
              required
              placeholder={t('formOportunidade.tituloPlaceholder')}
              value={form.title}
              error={shown('title')}
              onChange={(event) => update('title', event.target.value)}
              onBlur={blur('title')}
            />
            <Textarea
              id={fieldId('summary')}
              label={t('formOportunidade.descricao')}
              required
              rows={5}
              placeholder={t('formOportunidade.descricaoPlaceholder')}
              value={form.summary}
              error={shown('summary')}
              onChange={(event) => update('summary', event.target.value)}
              onBlur={blur('summary')}
            />
            <div className="user-form__row user-form__row--2">
              <Input
                id={fieldId('deadline')}
                type="date"
                label={t('formOportunidade.prazo')}
                required
                value={form.deadline}
                error={shown('deadline')}
                onChange={(event) => update('deadline', event.target.value)}
                onBlur={blur('deadline')}
              />
              <Input
                id={fieldId('applyUrl')}
                type="url"
                label={t('formOportunidade.link')}
                placeholder="https://"
                value={form.applyUrl}
                error={shown('applyUrl')}
                onChange={(event) => update('applyUrl', event.target.value)}
                onBlur={blur('applyUrl')}
              />
            </div>
            <fieldset className="user-form__fieldset">
              <legend className="user-form__legend">{t('formOportunidade.publico')}</legend>
              <div className="user-form__chips">
                {PUBLICO_ALVO.map((option) => (
                  <Chip
                    key={option}
                    active={form.audience.includes(option)}
                    onClick={() => update('audience', alternarPublico(form.audience, option))}
                  >
                    {audienceLabel(option)}
                  </Chip>
                ))}
              </div>
            </fieldset>
            {!editing && (
              <Select
                id="oportunidade-interesse"
                label={t('formOportunidade.area')}
                hint={t('formOportunidade.areaDica')}
                options={[
                  { value: '', label: t('formOportunidade.semArea') },
                  ...interestOptions.map((value) => ({ value, label: interestLabel(value) })),
                ]}
                value={form.interest}
                onChange={(event) => update('interest', event.target.value)}
              />
            )}
            {form.interest && (
              <Checkbox
                label={t('formOportunidade.notificar', {
                  interest: interestLabel(form.interest),
                  count: formatNumber(audienceCount),
                })}
                checked={form.notify}
                onChange={(event) => update('notify', event.target.checked)}
              />
            )}
            <div className="user-form__actions">
              {editing ? (
                <>
                  <Link to="/admin/oportunidades" className="btn btn--secondary btn--md">
                    {t('formOportunidade.cancelar')}
                  </Link>
                  <Button type="submit" disabled={busy}>
                    {t('formOportunidade.guardarAlteracoes')}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" disabled={busy} onClick={() => save(true)}>
                    {t('formOportunidade.guardarRascunho')}
                  </Button>
                  <Button type="submit" disabled={busy}>
                    {t('formOportunidade.publicar')}
                  </Button>
                </>
              )}
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card opportunity-preview" aria-labelledby="oportunidade-previsualizacao">
          <h2 id="oportunidade-previsualizacao" className="user-form__card-title">
            {t('formOportunidade.preVisualizacao')}
          </h2>
          <OpportunityPreview form={form} />
          <p className="user-form__muted">{t('formOportunidade.assimAparece')}</p>
        </Card>
      </div>

      {opportunity && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          icon="!"
          title={t('formOportunidade.confirmarTitulo')}
          description={`${t('formOportunidade.confirmarTexto', { title: form.title.trim(), entity: form.entity.trim() })}${
            recipientCount > 0
              ? tc(recipientCount, 'formOportunidade.confirmarAvisados.um', 'formOportunidade.confirmarAvisados.varios', {
                  count: formatNumber(recipientCount),
                })
              : ''
          }`}
          actions={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                {t('formOportunidade.continuarEditar')}
              </Button>
              <Button disabled={busy} onClick={saveChanges}>
                {busy ? t('formOportunidade.aGuardar') : t('formOportunidade.guardarAlteracoes')}
              </Button>
            </>
          }
        />
      )}
    </div>
  )
}

export default AdminOpportunityForm
