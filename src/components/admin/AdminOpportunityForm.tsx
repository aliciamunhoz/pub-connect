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
import { numero } from '../../data/notificacoesAdmin'
import { OPPORTUNITY_TYPE_TONE } from '../../data/oportunidades'
import { editarOportunidade } from '../../data/oportunidadesAdmin'
import type { AppData, Opportunity, OpportunityType, User } from '../../types'
import { formatDate } from '../../utils/format'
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
  // Textos de exemplo enquanto os campos estão vazios.
  const meta = [
    form.entity.trim() || 'Entidade',
    form.deadline ? `Candidaturas até ${formatDate(form.deadline)}` : 'Prazo por definir',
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
          {form.type ? OPPORTUNITY_TYPE_LABELS[form.type] : 'Tipo'}
        </Chip>
        <h3 className="opportunity-card__title">{form.title.trim() || 'Título da oportunidade'}</h3>
        <p className="opportunity-card__meta">{meta}</p>
      </div>
    </Card>
  )
}

/** Formulário de criação/edição de oportunidade do administrador. No fim abre o resumo do que foi gravado. */
function AdminOpportunityForm({ db, admin, opportunity }: AdminOpportunityFormProps) {
  const navigate = useNavigate()
  const toast = useToast()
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

  const save = async (rascunho: boolean) => {
    setSubmitted(rascunho ? 'rascunho' : 'publicar')
    const current = validarOportunidade(form, rascunho)
    const first = CAMPOS_OPORTUNIDADE.find((field) => current[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info(rascunho ? 'Preenche o tipo, a entidade, o título e o prazo para guardar o rascunho.' : 'Corrige os campos assinalados antes de publicar.')
      return
    }
    setBusy(true)
    try {
      // Publica (ou guarda em rascunho) e abre a lista filtrada pelo título.
      const { opportunity, notified } = await publicarOportunidade(admin.id, paraNovaOportunidade(form, rascunho))
      navigate(`/admin/oportunidades?q=${encodeURIComponent(opportunity.title)}`)
      saved.show({
        title: rascunho ? 'Rascunho guardado' : 'Oportunidade publicada',
        description: rascunho
          ? 'Fica nos rascunhos até a publicares.'
          : notified > 0
            ? `Já está no Centro de Oportunidades. ${notified === 1 ? '1 estudante foi avisado.' : `${numero(notified)} estudantes foram avisados.`}`
            : 'Já está no Centro de Oportunidades.',
        summary: resumoOportunidade(opportunity),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar a oportunidade.')
      setBusy(false)
    }
  }

  const requestSave = () => {
    setSubmitted('publicar')
    const first = CAMPOS_OPORTUNIDADE.find((field) => errors[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info('Corrige os campos assinalados antes de guardar.')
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
      if (avisados > 0) parts.push(avisados === 1 ? '1 interessado avisado' : `${numero(avisados)} interessados avisados`)
      navigate(`/admin/oportunidades?q=${encodeURIComponent(result.opportunity.title)}`)
      saved.show({
        title: 'Alterações guardadas',
        description: parts.join(' · '),
        before: resumoOportunidade(opportunity),
        summary: resumoOportunidade(result.opportunity),
      })
    } catch (err) {
      setConfirming(false)
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar as alterações.')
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
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/oportunidades">Oportunidades</Link>
          </li>
          {opportunity && <li>{opportunity.title}</li>}
          <li aria-current="page">{editing ? 'Editar' : 'Publicar'}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{editing ? 'Editar oportunidade' : 'Publicar oportunidade'}</h1>
        <p className="user-form__subtitle">
          {opportunity
            ? opportunity.status === 'ativa'
              ? `As alterações ficam visíveis no Centro de Oportunidades e são comunicadas aos ${numero(opportunity.interested)} interessados`
              : 'As alterações ficam guardadas na oportunidade'
            : 'Será visível no Centro de Oportunidades'}
        </p>
      </header>

      <div className="user-form__layout opportunity-form__layout">
        <Card as="section" className="user-form__card" aria-labelledby="oportunidade-detalhes">
          <form className="user-form__card" noValidate onSubmit={submit}>
            <h2 id="oportunidade-detalhes" className="user-form__card-title">
              Detalhes
            </h2>
            <div className="user-form__row user-form__row--2">
              <Select
                id={fieldId('type')}
                label="Tipo"
                required
                placeholder="Escolhe o tipo"
                options={TIPOS_OPORTUNIDADE}
                value={form.type}
                error={shown('type')}
                onChange={(event) => update('type', event.target.value as OpportunityType)}
                onBlur={blur('type')}
              />
              <Input
                id={fieldId('entity')}
                label="Entidade"
                required
                placeholder="Ex.: Empresa X"
                value={form.entity}
                error={shown('entity')}
                onChange={(event) => update('entity', event.target.value)}
                onBlur={blur('entity')}
              />
            </div>
            <Input
              id={fieldId('title')}
              label="Título / área"
              required
              placeholder="Ex.: Desenvolvimento de Software"
              value={form.title}
              error={shown('title')}
              onChange={(event) => update('title', event.target.value)}
              onBlur={blur('title')}
            />
            <Textarea
              id={fieldId('summary')}
              label="Descrição"
              required
              rows={5}
              placeholder="Descreve a oportunidade, a duração e o que a entidade oferece…"
              value={form.summary}
              error={shown('summary')}
              onChange={(event) => update('summary', event.target.value)}
              onBlur={blur('summary')}
            />
            <div className="user-form__row user-form__row--2">
              <Input
                id={fieldId('deadline')}
                type="date"
                label="Prazo de candidatura"
                required
                value={form.deadline}
                error={shown('deadline')}
                onChange={(event) => update('deadline', event.target.value)}
                onBlur={blur('deadline')}
              />
              <Input
                id={fieldId('applyUrl')}
                type="url"
                label="Link de candidatura"
                placeholder="https://"
                value={form.applyUrl}
                error={shown('applyUrl')}
                onChange={(event) => update('applyUrl', event.target.value)}
                onBlur={blur('applyUrl')}
              />
            </div>
            <fieldset className="user-form__fieldset">
              <legend className="user-form__legend">Público-alvo</legend>
              <div className="user-form__chips">
                {PUBLICO_ALVO.map((option) => (
                  <Chip
                    key={option}
                    active={form.audience.includes(option)}
                    onClick={() => update('audience', alternarPublico(form.audience, option))}
                  >
                    {option}
                  </Chip>
                ))}
              </div>
            </fieldset>
            {!editing && (
              <Select
                id="oportunidade-interesse"
                label="Área de interesse"
                hint="Usada nas recomendações aos estudantes"
                options={[{ value: '', label: 'Sem área' }, ...interestOptions.map((value) => ({ value, label: value }))]}
                value={form.interest}
                onChange={(event) => update('interest', event.target.value)}
              />
            )}
            {form.interest && (
              <Checkbox
                label={`Notificar utilizadores com interesse em “${form.interest}” (${numero(audienceCount)})`}
                checked={form.notify}
                onChange={(event) => update('notify', event.target.checked)}
              />
            )}
            <div className="user-form__actions">
              {editing ? (
                <>
                  <Link to="/admin/oportunidades" className="btn btn--secondary btn--md">
                    Cancelar
                  </Link>
                  <Button type="submit" disabled={busy}>
                    Guardar alterações
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" disabled={busy} onClick={() => save(true)}>
                    Guardar rascunho
                  </Button>
                  <Button type="submit" disabled={busy}>
                    Publicar
                  </Button>
                </>
              )}
            </div>
          </form>
        </Card>

        <Card as="section" className="user-form__card opportunity-preview" aria-labelledby="oportunidade-previsualizacao">
          <h2 id="oportunidade-previsualizacao" className="user-form__card-title">
            Pré-visualização
          </h2>
          <OpportunityPreview form={form} />
          <p className="user-form__muted">Assim aparece aos estudantes no Centro de Oportunidades.</p>
        </Card>
      </div>

      {opportunity && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          icon="!"
          title="Guardar alterações?"
          description={`As alterações à oportunidade “${form.title.trim()}” (${form.entity.trim()}) vão ficar visíveis no Centro de Oportunidades.${
            opportunity.status === 'ativa' && opportunity.interested > 0
              ? ` Os ${numero(opportunity.interested)} interessados serão avisados.`
              : ''
          }`}
          actions={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Continuar a editar
              </Button>
              <Button disabled={busy} onClick={saveChanges}>
                {busy ? 'A guardar…' : 'Guardar alterações'}
              </Button>
            </>
          }
        />
      )}
    </div>
  )
}

export default AdminOpportunityForm
