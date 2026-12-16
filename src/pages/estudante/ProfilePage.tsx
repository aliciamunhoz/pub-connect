import { useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Chip from '../../components/ui/Chip'
import SegmentedControl from '../../components/ui/SegmentedControl'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Toggle from '../../components/ui/Toggle'
import { useLanguage } from '../../context/useLanguage'
import { useSession } from '../../context/useSession'
import { useSavedSummary } from '../../context/useSavedSummary'
import { useToast } from '../../context/useToast'
import { atualizarIdioma, atualizarPerfil } from '../../data/estudante'
import type { PerfilEstudante } from '../../data/estudante'
import { cursosDisponiveis, interessesDisponiveis, YEAR_OPTIONS } from '../../data/perfil'
import { resumoPerfil } from '../../data/resumos'
import { useDb } from '../../data/useDb'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { interestLabel } from '../../i18n/labels'
import { translate } from '../../i18n/translate'
import type { AppData, Language, StudentUser } from '../../types'
import './ProfilePage.css'

/** Id do formulário, para o botão Guardar fora dele. */
const FORM_ID = 'perfil-form'

/** Idiomas do seletor. */
const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'pt', label: 'Português' },
  { value: 'en', label: 'English' },
]

/** Campos editáveis do perfil a partir do utilizador. */
function toDraft(user: StudentUser): PerfilEstudante {
  return {
    name: user.name,
    course: user.course,
    year: user.year,
    interests: user.interests ?? [],
    international: user.international,
  }
}

/** Indica se o rascunho é igual ao guardado (para ativar o botão Guardar). */
function sameDraft(a: PerfilEstudante, b: PerfilEstudante) {
  return (
    a.name.trim() === b.name.trim() &&
    a.course === b.course &&
    a.year === b.year &&
    a.international === b.international &&
    a.interests.length === b.interests.length &&
    // Interesses comparados sem ligar à ordem.
    a.interests.every((item) => b.interests.includes(item))
  )
}

/** Formulário do perfil do estudante: dados, interesses, idioma e notificações. */
function ProfileForm({ db, user }: { db: AppData; user: StudentUser }) {
  const toast = useToast()
  const confirmation = useSavedSummary()
  const saved = toDraft(user)
  const [draft, setDraft] = useState<PerfilEstudante>(saved)
  const [nameError, setNameError] = useState<string | undefined>()
  const [adding, setAdding] = useState(false)
  const [newInterest, setNewInterest] = useState('')
  const [interestError, setInterestError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const { t, tc } = useLanguage()

  // Há alterações por gravar? (ativa o botão Guardar)
  const dirty = !sameDraft(draft, saved)
  // Interesses sugeridos mais os já escolhidos, sem repetidos e por ordem alfabética.
  const available = [...new Set([...interessesDisponiveis(db, user), ...draft.interests])].sort((a, b) =>
    a.localeCompare(b, 'pt'),
  )
  const courses = cursosDisponiveis(db, user.course)
  const language = user.language ?? 'pt'

  const update = (patch: Partial<PerfilEstudante>) => setDraft((current) => ({ ...current, ...patch }))

  const toggleInterest = (interest: string) =>
    update({
      interests: draft.interests.includes(interest)
        ? draft.interests.filter((item) => item !== interest)
        : [...draft.interests, interest],
    })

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
    // Se já existe (ignorando maiúsculas), usa o existente em vez de criar um repetido.
    const existing = available.find((item) => item.toLowerCase() === value.toLowerCase())
    const interest = existing ?? value
    if (!draft.interests.includes(interest)) update({ interests: [...draft.interests, interest] })
    setNewInterest('')
    setInterestError(undefined)
    setAdding(false)
  }

  const handleInterestKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter adiciona sem submeter o formulário; Esc cancela.
    if (event.key === 'Enter') {
      event.preventDefault()
      addInterest()
    }
    if (event.key === 'Escape') {
      setAdding(false)
      setNewInterest('')
      setInterestError(undefined)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft.name.trim()) {
      setNameError(t('perfilEst.erroNome'))
      document.getElementById('perfil-nome')?.focus()
      toast.info(t('formEventoAdmin.corrigeGuardar'))
      return
    }
    setNameError(undefined)
    setBusy(true)
    try {
      const result = await atualizarPerfil(user.id, draft)
      // Atualiza o rascunho com o que foi gravado (ex.: nome sem espaços a mais).
      setDraft(result)
      confirmation.show({
        title: t('perfilEst.atualizado'),
        before: resumoPerfil(user),
        summary: resumoPerfil({ ...user, ...result }),
      })
    } catch (err) {
      toast.info(err instanceof Error ? err.message : t('perfilStaff.erroGuardar'))
    } finally {
      setBusy(false)
    }
  }

  const changeLanguage = async (value: Language) => {
    // O idioma grava logo, sem esperar pelo botão Guardar.
    if (value === language) return
    try {
      await atualizarIdioma(user.id, value)
      // A mensagem já sai no idioma escolhido.
      toast.info(translate(value, 'perfilEst.idiomaAlterado'))
    } catch {
      toast.info(t('perfilEst.erroIdioma'))
    }
  }

  return (
    <div className="profile">
      <header className="profile__header">
        <div className="profile__heading">
          <h1 className="profile__title">{t('menu.perfil')}</h1>
          <p className="profile__muted">{t('perfilEst.subtitulo')}</p>
        </div>
        <div className="profile__header-actions">
          {dirty && <span className="profile__dirty">{t('perfilEst.porGuardar')}</span>}
          <Button type="submit" form={FORM_ID} disabled={busy || !dirty}>
            {t('formEventoAdmin.guardarAlteracoes')}
          </Button>
        </div>
      </header>

      <div className="profile__layout">
        <form id={FORM_ID} className="profile__main" noValidate onSubmit={submit}>
          <Card as="section" aria-labelledby="perfil-dados">
            <h2 id="perfil-dados" className="profile__card-title">
              {t('perfilEst.dados')}
            </h2>
            <div className="profile__avatar" aria-hidden="true">
              {user.initials}
            </div>
            <div className="profile__grid">
              <Input
                id="perfil-nome"
                label={t('exportar.colNome')}
                required
                autoComplete="name"
                value={draft.name}
                error={nameError}
                onChange={(event) => {
                  update({ name: event.target.value })
                  if (nameError) setNameError(undefined)
                }}
              />
              <Input
                label={t('perfilStaff.email')}
                type="email"
                value={user.email}
                readOnly
                hint={t('perfilEst.emailHint')}
              />
              <Select
                label={t('exportar.colCurso')}
                value={draft.course}
                options={courses.map((course) => ({ value: course, label: course }))}
                onChange={(event) => update({ course: event.target.value })}
              />
              <Select
                label={t('camposUtilizador.ano')}
                value={String(draft.year)}
                options={YEAR_OPTIONS}
                onChange={(event) => update({ year: Number(event.target.value) })}
              />
            </div>
          </Card>

          <Card as="section" aria-labelledby="perfil-interesses">
            <h2 id="perfil-interesses" className="profile__card-title">
              {t('camposUtilizador.interesses')}
            </h2>
            <p className="profile__small" id="perfil-interesses-ajuda">
              {t('perfilEst.usadosAntes')}
              <Link to="/estudante">{t('perfilEst.paginaInicial')}</Link>
              {t('perfilEst.usadosDepois')}
            </p>
            <div
              className="profile__chips"
              role="group"
              aria-labelledby="perfil-interesses"
              aria-describedby="perfil-interesses-ajuda"
            >
              {available.map((interest) => (
                <Chip key={interest} active={draft.interests.includes(interest)} onClick={() => toggleInterest(interest)}>
                  {interestLabel(interest)}
                </Chip>
              ))}
              {!adding && <Chip onClick={() => setAdding(true)}>{t('camposUtilizador.adicionarChip')}</Chip>}
            </div>
            {adding && (
              <div className="profile__add">
                <Input
                  label={t('camposUtilizador.novoInteresse')}
                  autoFocus
                  maxLength={30}
                  value={newInterest}
                  error={interestError}
                  onChange={(event) => setNewInterest(event.target.value)}
                  onKeyDown={handleInterestKey}
                />
                <div className="profile__add-actions">
                  <Button size="sm" onClick={addInterest}>
                    {t('camposUtilizador.adicionar')}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAdding(false)
                      setNewInterest('')
                      setInterestError(undefined)
                    }}
                  >
                    {t('envio.cancelar')}
                  </Button>
                </div>
              </div>
            )}
            <p className="profile__small" aria-live="polite">
              {draft.interests.length === 0
                ? t('perfilEst.semInteresses')
                : tc(draft.interests.length, 'perfilEst.escolhidos.um', 'perfilEst.escolhidos.varios')}
            </p>
          </Card>
        </form>

        <div className="profile__aside">
          <Card as="section" aria-labelledby="perfil-idioma">
            <h2 id="perfil-idioma" className="profile__card-title">
              {t('topo.idioma')}
            </h2>
            <SegmentedControl
              labelledBy="perfil-idioma"
              options={LANGUAGES.map((item) => ({ ...item, lang: item.value }))}
              value={language}
              onChange={changeLanguage}
            />
          </Card>

          <Card as="section" aria-labelledby="perfil-internacional">
            <h2 id="perfil-internacional" className="profile__card-title">
              {t('camposUtilizador.internacional')}
            </h2>
            <p className="profile__small">
              {t('perfilEst.internacionalTexto')}
            </p>
            <Toggle
              label={t('perfilEst.ativarInternacional')}
              form={FORM_ID}
              checked={draft.international}
              onChange={(event) => update({ international: event.target.checked })}
            />
          </Card>
        </div>
      </div>
    </div>
  )
}

/** Perfil do estudante. */
function ProfilePage() {
  const { t } = useLanguage()
  useDocumentTitle(t('menu.perfil'))
  const { user: sessionUser } = useSession()
  const { db, error } = useDb()

  // Enquanto os dados não estão prontos, mostra o erro ou a mensagem de carregamento.
  if (error) return <p className="profile__muted">{t('perfilEst.erroCarregar', { error })}</p>
  if (!db || !sessionUser) return <p className="profile__muted">{t('comum.aCarregar')}</p>

  const user = db.users.find((item) => item.id === sessionUser.id)
  if (!user || user.role !== 'estudante') return <p className="profile__muted">{t('perfilStaff.naoEncontrado')}</p>

  return <ProfileForm key={user.id} db={db} user={user} />
}

export default ProfilePage
