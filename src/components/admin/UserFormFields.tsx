import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import Button from '../ui/Button'
import Checkbox from '../ui/Checkbox'
import Chip from '../ui/Chip'
import Input from '../ui/Input'
import Select from '../ui/Select'
import Toggle from '../ui/Toggle'
import { COURSE_OPTIONS, PERMISSION_GROUPS, ROLE_OPTIONS, YEAR_OPTIONS } from '../../data/formularioUtilizador'
import type { CampoUtilizador, UtilizadorForm } from '../../data/formularioUtilizador'
import { useLanguage } from '../../context/useLanguage'
import { interestLabel } from '../../i18n/labels'
import type { Permission, Role } from '../../types'
import { userFieldId } from './useUserForm'
import './UserForm.css'

/** Devolve o erro de um campo só se já deve ser mostrado. */
type Shown = (field: CampoUtilizador) => string | undefined

/** Props comuns aos blocos de campos, vindas de `useUserForm`. */
type FieldsProps = {
  form: UtilizadorForm
  shown: Shown
  update: <K extends keyof UtilizadorForm>(key: K, value: UtilizadorForm[K]) => void
  blur: (field: CampoUtilizador) => () => void
}

/** Campos de nome e email institucional. */
export function NameEmailFields({ form, shown, update, blur }: FieldsProps) {
  const { t } = useLanguage()
  return (
    <div className="user-form__row user-form__row--2">
      <Input
        id={userFieldId('name')}
        label={t('camposUtilizador.nome')}
        required
        autoComplete="off"
        placeholder={t('camposUtilizador.nomePlaceholder')}
        value={form.name}
        error={shown('name')}
        onChange={(event) => update('name', event.target.value)}
        onBlur={blur('name')}
      />
      <Input
        id={userFieldId('email')}
        label={t('camposUtilizador.email')}
        required
        type="email"
        autoComplete="off"
        placeholder="nome.apelido@upb.pt"
        value={form.email}
        error={shown('email')}
        onChange={(event) => update('email', event.target.value)}
        onBlur={blur('email')}
      />
    </div>
  )
}

/** Props do seletor de papel. */
type RoleSelectProps = {
  value: Role
  disabled?: boolean
  hint?: string
  onChange: (role: Role) => void
}

/** Seletor de papel com a descrição do papel escolhido. */
export function RoleSelect({ value, disabled, hint, onChange }: RoleSelectProps) {
  const { t } = useLanguage()
  return (
    <Select
      label={t('camposUtilizador.papel')}
      required
      options={ROLE_OPTIONS}
      value={value}
      disabled={disabled}
      hint={hint}
      onChange={(event) => onChange(event.target.value as Role)}
    />
  )
}

/** Campos de curso e ano (só estudantes). */
export function CourseFields({ form, shown, update, blur }: FieldsProps) {
  const { t } = useLanguage()
  // Staff indica o serviço ou a entidade em vez de curso e ano.
  if (form.role !== 'estudante') {
    return (
      <Input
        id={userFieldId('entity')}
        label={t('camposUtilizador.entidade')}
        required
        placeholder={t('camposUtilizador.entidadePlaceholder')}
        value={form.entity}
        error={shown('entity')}
        onChange={(event) => update('entity', event.target.value)}
        onBlur={blur('entity')}
      />
    )
  }

  return (
    <>
      <Select
        id={userFieldId('course')}
        label={t('camposUtilizador.curso')}
        required
        placeholder={t('camposUtilizador.cursoPlaceholder')}
        options={COURSE_OPTIONS}
        value={form.course}
        error={shown('course')}
        onChange={(event) => update('course', event.target.value)}
        onBlur={blur('course')}
      />
      <Select
        id={userFieldId('year')}
        label={t('camposUtilizador.ano')}
        required
        options={YEAR_OPTIONS}
        value={form.year}
        error={shown('year')}
        onChange={(event) => update('year', event.target.value)}
        onBlur={blur('year')}
      />
    </>
  )
}

/** Checkbox de estudante internacional. */
export function InternationalField({ form, update }: Pick<FieldsProps, 'form' | 'update'>) {
  const { t } = useLanguage()
  if (form.role !== 'estudante') return null
  return (
    <Checkbox
      label={t('camposUtilizador.internacional')}
      checked={form.international}
      onChange={(event) => update('international', event.target.checked)}
    />
  )
}

/** Props do campo de interesses. */
type InterestsProps = {
  legend?: string
  options: string[]
  value: string[]
  onChange: (value: string[]) => void
}

/** Chips de interesses, com a opção de acrescentar um interesse novo. */
export function InterestsField({ legend, options, value, onChange }: InterestsProps) {
  const { t } = useLanguage()
  const [extra, setExtra] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  // Junta às opções os interesses novos criados neste formulário.
  const all = [...options, ...extra.filter((item) => !options.includes(item))]

  const toggle = (interest: string) =>
    onChange(value.includes(interest) ? value.filter((item) => item !== interest) : [...value, interest])

  const add = () => {
    // Normaliza espaços e põe a primeira letra em maiúscula.
    const text = draft.trim().replace(/\s+/g, ' ')
    if (!text) return
    const label = text.charAt(0).toUpperCase() + text.slice(1)
    // Se já existe (ignorando maiúsculas), reutiliza-o em vez de criar um repetido.
    const existing = all.find((item) => item.toLowerCase() === label.toLowerCase())
    const interest = existing ?? label
    if (!existing) setExtra((current) => [...current, interest])
    if (!value.includes(interest)) onChange([...value, interest])
    setDraft('')
    setAdding(false)
  }

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter adiciona sem submeter o formulário; Esc cancela.
    if (event.key === 'Enter') {
      event.preventDefault()
      add()
    }
    if (event.key === 'Escape') {
      setDraft('')
      setAdding(false)
    }
  }

  return (
    <fieldset className="user-form__fieldset">
      <legend className="user-form__legend">{legend ?? t('camposUtilizador.interesses')}</legend>
      <div className="user-form__chips">
        {all.map((interest) => (
          <Chip key={interest} active={value.includes(interest)} onClick={() => toggle(interest)}>
            {interestLabel(interest)}
          </Chip>
        ))}
        {!adding && (
          <Chip onClick={() => setAdding(true)} className="user-form__add">
            {t('camposUtilizador.adicionarChip')}
          </Chip>
        )}
      </div>
      {adding && (
        <div className="user-form__add-row">
          <Input
            label={t('camposUtilizador.novoInteresse')}
            autoFocus
            placeholder={t('camposUtilizador.novoInteressePlaceholder')}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={keyDown}
          />
          <Button type="button" variant="secondary" size="sm" disabled={!draft.trim()} onClick={add}>
            {t('camposUtilizador.adicionar')}
          </Button>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => {
              setDraft('')
              setAdding(false)
            }}
          >
            {t('camposUtilizador.cancelar')}
          </Button>
        </div>
      )}
    </fieldset>
  )
}

/** Props do campo de permissões. `grouped` mostra as permissões por área. */
type PermissionsProps = {
  role: Role
  value: Permission[]
  grouped?: boolean
  onChange: (value: Permission[]) => void
}

/** Checkboxes de permissões do staff. */
export function PermissionsField({ role, value, grouped = true, onChange }: PermissionsProps) {
  const { t } = useLanguage()
  // Estudantes não têm permissões de gestão.
  if (role === 'estudante') {
    return (
      <div className="user-form__fieldset">
        <p className="user-form__legend">{t('camposUtilizador.permissoes')}</p>
        <p className="user-form__muted">{t('camposUtilizador.semPermissoes')}</p>
      </div>
    )
  }

  // O administrador tem sempre todas as permissões (as caixas ficam bloqueadas).
  const admin = role === 'admin'
  const toggle = (permission: Permission, checked: boolean) =>
    onChange(checked ? [...value, permission] : value.filter((item) => item !== permission))

  return (
    <fieldset className="user-form__fieldset">
      <legend className="user-form__legend">{t('camposUtilizador.permissoes')}</legend>
      {admin && <p className="user-form__muted">{t('camposUtilizador.adminTodas')}</p>}
      {PERMISSION_GROUPS.map((group) => (
        <div key={group.title} className="user-form__permission-group" role="group" aria-label={group.title}>
          {grouped && <p className="user-form__group-title">{group.title}</p>}
          {group.items.map((item) => (
            <Toggle
              key={item.value}
              label={item.label}
              checked={admin || value.includes(item.value)}
              disabled={admin}
              onChange={(event) => toggle(item.value, event.target.checked)}
            />
          ))}
        </div>
      ))}
    </fieldset>
  )
}
