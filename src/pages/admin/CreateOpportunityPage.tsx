import { useState } from 'react'
import type { FormEvent } from 'react'
import { Briefcase } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Checkbox from '../../components/ui/Checkbox'
import Chip from '../../components/ui/Chip'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { useSession } from '../../context/useSession'
import { useToast } from '../../context/useToast'
import { publicarOportunidade } from '../../data/admin'
import {
  CAMPOS_OPORTUNIDADE,
  PUBLICO_ALVO,
  TIPOS_OPORTUNIDADE,
  alternarPublico,
  formularioOportunidadeVazio,
  interessadosEm,
  paraNovaOportunidade,
  validarOportunidade,
} from '../../data/formularioOportunidade'
import type { CampoOportunidade, OportunidadeForm } from '../../data/formularioOportunidade'
import { interessesDisponiveis } from '../../data/formularioUtilizador'
import { numero } from '../../data/notificacoesAdmin'
import { OPPORTUNITY_TYPE_TONE } from '../../data/oportunidades'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import type { AppData, OpportunityType, User } from '../../types'
import { formatDate } from '../../utils/format'
import { OPPORTUNITY_TYPE_LABELS } from '../../data/utils'
import '../../components/admin/UserForm.css'
import '../estudante/OpportunitiesPage.css'
import './CreateOpportunityPage.css'

const fieldId = (field: CampoOportunidade) => `oportunidade-${field}`

type FormProps = { db: AppData; admin: User }

function OpportunityPreview({ form }: { form: OportunidadeForm }) {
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

function CreateOpportunityForm({ db, admin }: FormProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState<OportunidadeForm>(formularioOportunidadeVazio)
  const [touched, setTouched] = useState<Partial<Record<CampoOportunidade, boolean>>>({})
  const [submitted, setSubmitted] = useState<'publicar' | 'rascunho' | null>(null)
  const [busy, setBusy] = useState(false)
  const [interestOptions] = useState(() => interessesDisponiveis(db))

  const errors = validarOportunidade(form, submitted === 'rascunho')
  const shown = (field: CampoOportunidade) => (touched[field] || submitted ? errors[field] : undefined)
  const update = <K extends keyof OportunidadeForm>(key: K, value: OportunidadeForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  const blur = (field: CampoOportunidade) => () => setTouched((current) => ({ ...current, [field]: true }))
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
      const { opportunity, notified } = await publicarOportunidade(admin.id, paraNovaOportunidade(form, rascunho))
      if (rascunho) toast.success(`Rascunho “${opportunity.title}” guardado`)
      else
        toast.success(
          notified > 0
            ? `Oportunidade publicada. ${notified === 1 ? '1 estudante foi avisado.' : `${notified} estudantes foram avisados.`}`
            : 'Oportunidade publicada no Centro de Oportunidades',
        )
      navigate(`/admin/oportunidades?q=${encodeURIComponent(opportunity.title)}`)
    } catch (err) {
      toast.info(err instanceof Error ? err.message : 'Não foi possível guardar a oportunidade.')
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save(false)
  }

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label="Caminho">
        <ol>
          <li>
            <Link to="/admin/oportunidades">Oportunidades</Link>
          </li>
          <li aria-current="page">Publicar</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">Publicar oportunidade</h1>
        <p className="user-form__subtitle">Será visível no Centro de Oportunidades</p>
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
            <Select
              id="oportunidade-interesse"
              label="Área de interesse"
              hint="Usada nas recomendações aos estudantes"
              options={[{ value: '', label: 'Sem área' }, ...interestOptions.map((value) => ({ value, label: value }))]}
              value={form.interest}
              onChange={(event) => update('interest', event.target.value)}
            />
            {form.interest && (
              <Checkbox
                label={`Notificar utilizadores com interesse em “${form.interest}” (${numero(audienceCount)})`}
                checked={form.notify}
                onChange={(event) => update('notify', event.target.checked)}
              />
            )}
            <div className="user-form__actions">
              <Button variant="secondary" disabled={busy} onClick={() => save(true)}>
                Guardar rascunho
              </Button>
              <Button type="submit" disabled={busy}>
                Publicar
              </Button>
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
    </div>
  )
}

function CreateOpportunityPage() {
  useDocumentTitle('Publicar oportunidade')
  const { user } = useSession()
  const { db, error } = useDb()

  if (error) return <p className="user-form__muted">Não foi possível carregar os dados: {error}</p>
  if (!db || !user) return <p className="user-form__muted">A carregar…</p>

  return <CreateOpportunityForm db={db} admin={user} />
}

export default CreateOpportunityPage
