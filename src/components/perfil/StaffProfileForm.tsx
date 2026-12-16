import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import Input from '../ui/Input'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import Toggle from '../ui/Toggle'
import { useLanguage } from '../../context/useLanguage'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { resumoPerfil } from '../../data/resumos'
import { LOGO_ACCEPT, gerarLogo } from '../../data/nucleo'
import { interestLabel } from '../../i18n/labels'
import {
  BIO_MAX,
  CAMPOS_PERFIL_STAFF,
  IDIOMAS,
  atualizarPerfilStaff,
  cargosDisponiveis,
  entidadesDisponiveis,
  erroDaFoto,
  formularioDoPerfilStaff,
  iniciais,
  interessesDoPerfil,
  papelDoPerfil,
  resumoDeAtividade,
  rotulosDoPerfil,
  validarPerfilStaff,
} from '../../data/perfilStaff'
import type { CampoPerfilStaff, PerfilStaffForm } from '../../data/perfilStaff'
import type { AppData, Language, StaffUser } from '../../types'
import '../admin/UserForm.css'
import './StaffProfileForm.css'

/** `homePath` é para onde volta o botão Cancelar. */
export type StaffProfileFormProps = {
  db: AppData
  user: StaffUser
  homePath: string
}

/** Id do input de cada campo, usado para focar o primeiro erro. */
const fieldId = (field: CampoPerfilStaff) => `perfil-staff-${field}`

/** Fotografia de perfil ou, sem fotografia, as iniciais. */
function Avatar({ src, initials, size }: { src: string; initials: string; size: 'lg' | 'md' }) {
  const className = `staff-profile__avatar staff-profile__avatar--${size}`
  // Com fotografia mostra a imagem; sem ela, as iniciais.
  if (src) return <img className={className} src={src} alt="" />
  return (
    <span className={className} aria-hidden="true">
      {initials}
    </span>
  )
}

/** Perfil do organizador ou administrador: dados pessoais, contactos, privacidade e preferências. */
function StaffProfileForm({ db, user, homePath }: StaffProfileFormProps) {
  const toast = useToast()
  const confirmation = useSavedSummary()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<PerfilStaffForm>(() => formularioDoPerfilStaff(user))
  const [touched, setTouched] = useState<Partial<Record<CampoPerfilStaff, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newInterest, setNewInterest] = useState('')
  const [interestError, setInterestError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const { t, language } = useLanguage()

  // Rótulos dos campos mudam com o papel (serviço no admin, entidade no organizador).
  const labels = rotulosDoPerfil(user)
  const errors = validarPerfilStaff(form)
  const errorOf = (field: CampoPerfilStaff) => (submitted || touched[field] ? errors[field] : undefined)
  // Iniciais do nome escrito, para a pré-visualização.
  const initials = iniciais(form.name, user.initials)
  // Opções de interesses: os do utilizador mais os escolhidos no formulário.
  const interests = interessesDoPerfil(user, form)
  const role = papelDoPerfil(user)
  // O cargo guardado (ex.: "Organizadora") está em português; em inglês usa o nome do perfil.
  const roleLabel = language === 'pt' ? user.roleLabel || role : role

  const update = <K extends keyof PerfilStaffForm>(key: K, value: PerfilStaffForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))
  const touch = (field: CampoPerfilStaff) => setTouched((current) => ({ ...current, [field]: true }))

  const toggleInterest = (interest: string) =>
    update(
      'interests',
      form.interests.includes(interest) ? form.interests.filter((item) => item !== interest) : [...form.interests, interest],
    )

  const closeAdd = () => {
    setAdding(false)
    setNewInterest('')
    setInterestError(undefined)
  }

  const addInterest = () => {
    const value = newInterest.trim()
    if (!value) {
      setInterestError(t('perfilStaff.erroInteresse'))
      return
    }
    if (value.length > 30) {
      setInterestError(t('perfilStaff.erroInteresseLongo'))
      return
    }
    // Se já existe (ignorando maiúsculas), usa o existente.
    const existing = interests.find((item) => item.toLowerCase() === value.toLowerCase()) ?? value
    if (!form.interests.includes(existing)) update('interests', [...form.interests, existing])
    closeAdd()
  }

  const handleInterestKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter adiciona sem submeter o formulário; Esc cancela.
    if (event.key === 'Enter') {
      event.preventDefault()
      addInterest()
    }
    if (event.key === 'Escape') closeAdd()
  }

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Limpa o input para poder escolher o mesmo ficheiro outra vez.
    event.target.value = ''
    if (!file) return
    const error = erroDaFoto(file)
    if (error) {
      setPhotoError(error)
      return
    }
    try {
      // Reduz a imagem a um quadrado pequeno antes de a guardar.
      update('avatar', await gerarLogo(file))
      setPhotoError(null)
    } catch {
      setPhotoError(t('perfilStaff.erroLerFoto'))
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    const first = CAMPOS_PERFIL_STAFF.find((field) => errors[field])
    if (first) {
      document.getElementById(fieldId(first))?.focus()
      toast.info(t('formEventoAdmin.corrigeGuardar'))
      return
    }
    setBusy(true)
    try {
      const saved = await atualizarPerfilStaff(user.id, form)
      // Recarrega o formulário com o que foi gravado e limpa os erros.
      setForm(formularioDoPerfilStaff(saved))
      setSubmitted(false)
      setTouched({})
      confirmation.show({
        title: t('perfilStaff.guardado'),
        before: resumoPerfil(user),
        summary: resumoPerfil(saved),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('perfilStaff.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  // A pré-visualização mostra só os três primeiros interesses.
  const previewInterests = form.interests.slice(0, 3)

  return (
    <div className="user-form">
      <nav className="user-form__breadcrumb" aria-label={t('evento.caminho')}>
        <ol>
          <li>{t('perfilStaff.conta')}</li>
          <li aria-current="page">{t('perfilStaff.meuPerfil')}</li>
        </ol>
      </nav>

      <header className="user-form__header">
        <h1 className="user-form__title">{t('perfilStaff.titulo')}</h1>
        <p className="user-form__subtitle">{t('perfilStaff.subtitulo')}</p>
      </header>

      <form className="user-form__layout staff-profile__layout" noValidate onSubmit={submit}>
        <Card as="section" className="user-form__card" aria-labelledby="perfil-staff-publico">
          <h2 id="perfil-staff-publico" className="user-form__card-title">
            {t('perfilStaff.publico')}
          </h2>

          <div className="staff-profile__photo">
            <Avatar src={form.avatar} initials={initials} size="lg" />
            <div className="staff-profile__photo-text">
              <span className="staff-profile__photo-title">{t('perfilStaff.foto')}</span>
              <span className="user-form__muted">{t('perfilStaff.fotoRequisitos')}</span>
              {photoError && (
                <span className="staff-profile__error" role="alert">
                  {photoError}
                </span>
              )}
            </div>
            <div className="staff-profile__photo-actions">
              <input
                ref={fileRef}
                type="file"
                accept={LOGO_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={choosePhoto}
              />
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                {t('perfilStaff.alterarFoto')}
              </Button>
              <button
                type="button"
                className="staff-profile__link"
                disabled={!form.avatar}
                onClick={() => {
                  update('avatar', '')
                  setPhotoError(null)
                }}
              >
                {t('capa.remover')}
              </button>
            </div>
          </div>

          <div className="user-form__row user-form__row--2">
            <Input
              id={fieldId('name')}
              label={t('perfilStaff.nome')}
              required
              autoComplete="name"
              value={form.name}
              error={errorOf('name')}
              onBlur={() => touch('name')}
              onChange={(event) => update('name', event.target.value)}
            />
            <Input
              className="staff-profile__readonly"
              label={t('perfilStaff.email')}
              required
              type="email"
              value={user.email}
              readOnly
              hint={t('perfilStaff.emailHint')}
            />
          </div>

          <div className="user-form__row user-form__row--3">
            <Select
              label={t('perfilStaff.papel')}
              value={role}
              disabled
              options={[{ value: role, label: role }]}
            />
            <Select
              label={labels.entity}
              value={form.entity}
              options={entidadesDisponiveis(db, user)}
              onChange={(event) => update('entity', event.target.value)}
            />
            <Select
              label={labels.position}
              value={form.position}
              options={cargosDisponiveis(db, user)}
              onChange={(event) => update('position', event.target.value)}
            />
          </div>

          <Textarea
            id={fieldId('bio')}
            label={t('perfilStaff.bio', { max: BIO_MAX })}
            rows={3}
            value={form.bio}
            error={errorOf('bio')}
            hint={t('envio.caracteres', { count: form.bio.trim().length, max: BIO_MAX })}
            onBlur={() => touch('bio')}
            onChange={(event) => update('bio', event.target.value)}
          />

          <div className="user-form__row user-form__row--3">
            <Select
              label={t('perfilStaff.idioma')}
              value={form.language}
              options={IDIOMAS}
              onChange={(event) => update('language', event.target.value as Language)}
            />
            <Input
              id={fieldId('contact')}
              label={labels.contact}
              placeholder={labels.contactPlaceholder}
              value={form.contact}
              error={errorOf('contact')}
              onBlur={() => touch('contact')}
              onChange={(event) => update('contact', event.target.value)}
            />
            <Input
              id={fieldId('linkedin')}
              label={t('perfilStaff.linkedin')}
              placeholder={t('perfilStaff.linkedinPlaceholder')}
              value={form.linkedin}
              error={errorOf('linkedin')}
              onBlur={() => touch('linkedin')}
              onChange={(event) => update('linkedin', event.target.value)}
            />
          </div>

          <fieldset className="user-form__fieldset">
            <legend className="user-form__legend">{t('perfilStaff.interesses')}</legend>
            <div className="user-form__chips">
              {interests.map((interest) => (
                <Chip key={interest} active={form.interests.includes(interest)} onClick={() => toggleInterest(interest)}>
                  {interestLabel(interest)}
                </Chip>
              ))}
              {!adding && <Chip onClick={() => setAdding(true)}>{t('camposUtilizador.adicionarChip')}</Chip>}
            </div>
            {adding && (
              <div className="staff-profile__add">
                <Input
                  label={t('camposUtilizador.novoInteresse')}
                  autoFocus
                  maxLength={30}
                  value={newInterest}
                  error={interestError}
                  onChange={(event) => setNewInterest(event.target.value)}
                  onKeyDown={handleInterestKey}
                />
                <div className="staff-profile__add-actions">
                  <Button size="sm" onClick={addInterest}>
                    {t('camposUtilizador.adicionar')}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={closeAdd}>
                    {t('envio.cancelar')}
                  </Button>
                </div>
              </div>
            )}
          </fieldset>

          <fieldset className="user-form__fieldset">
            <legend className="user-form__legend">{t('perfilStaff.privacidade')}</legend>
            <div className="staff-profile__toggles">
              <Toggle
                label={t('perfilStaff.visivel')}
                checked={form.visible}
                onChange={(event) => update('visible', event.target.checked)}
              />
              <Toggle
                label={labels.showContact}
                checked={form.showContact}
                onChange={(event) => update('showContact', event.target.checked)}
              />
              <Toggle
                label={t('perfilStaff.sugestoes')}
                checked={form.suggestions}
                onChange={(event) => update('suggestions', event.target.checked)}
              />
            </div>
          </fieldset>

          <div className="user-form__actions">
            <Button variant="secondary" disabled={busy} onClick={() => navigate(homePath)}>
              {t('envio.cancelar')}
            </Button>
            <Button type="submit" disabled={busy}>
              {t('perfilStaff.guardar')}
            </Button>
          </div>
        </Card>

        <div className="user-form__aside staff-profile__aside">
          <Card as="section" className="user-form__card" aria-labelledby="perfil-staff-previsualizacao">
            <h2 id="perfil-staff-previsualizacao" className="user-form__card-title">
              {t('perfilStaff.preVisualizacao')}
            </h2>
            <div className="staff-profile__person">
              <Avatar src={form.avatar} initials={initials} size="md" />
              <div className="user-form__person-text">
                <span className="staff-profile__name">{form.name.trim() || user.name}</span>
                <span className="user-form__muted">
                  {roleLabel} · {form.entity}
                </span>
              </div>
            </div>
            {form.bio.trim() && <p className="staff-profile__bio">{form.bio.trim()}</p>}
            {previewInterests.length > 0 && (
              <div className="user-form__chips">
                {previewInterests.map((interest) => (
                  <Chip key={interest} active>
                    {interestLabel(interest)}
                  </Chip>
                ))}
              </div>
            )}
            <p className="user-form__muted">{resumoDeAtividade(db, user)}</p>
            {!form.visible && <p className="user-form__muted">{t('perfilStaff.oculto')}</p>}
          </Card>

          <Card as="section" className="user-form__card" aria-labelledby="perfil-staff-notificacoes">
            <h2 id="perfil-staff-notificacoes" className="user-form__card-title">
              {t('menu.notificacoes')}
            </h2>
            <p className="user-form__muted">{t('perfilStaff.notificacoesTexto')}</p>
            <div className="staff-profile__toggles">
              <Toggle
                label={t('perfilStaff.notificacoesApp')}
                checked={form.notifyApp}
                onChange={(event) => update('notifyApp', event.target.checked)}
              />
              <Toggle
                label={t('perfilStaff.resumoSemanal')}
                checked={form.weeklyEmail}
                onChange={(event) => update('weeklyEmail', event.target.checked)}
              />
              <Toggle
                label={t('perfilStaff.recomendacoes')}
                checked={form.recommendations}
                onChange={(event) => update('recommendations', event.target.checked)}
              />
            </div>
          </Card>
        </div>
      </form>
    </div>
  )
}

export default StaffProfileForm
