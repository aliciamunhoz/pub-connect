import { useEffect, useState } from 'react'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'
import Topbar from '../components/layout/Topbar'
import { ROLE_HOME } from '../components/layout/nav'
import Badge from '../components/ui/Badge'
import type { BadgeTone } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import type { ButtonSize, ButtonVariant } from '../components/ui/Button'
import Card from '../components/ui/Card'
import Checkbox from '../components/ui/Checkbox'
import Chip from '../components/ui/Chip'
import type { ChipTone } from '../components/ui/Chip'
import Input from '../components/ui/Input'
import KpiCard from '../components/ui/KpiCard'
import Modal from '../components/ui/Modal'
import Radio from '../components/ui/Radio'
import Table from '../components/ui/Table'
import type { TableColumn } from '../components/ui/Table'
import Tabs from '../components/ui/Tabs'
import Select from '../components/ui/Select'
import Textarea from '../components/ui/Textarea'
import Toggle from '../components/ui/Toggle'
import { useSession } from '../context/useSession'
import { useToast } from '../context/useToast'
import { REGISTRATION_STATUS, ROLE_LABELS, USER_STATUS } from '../components/ui/status'
import { loadDb } from '../data/store'
import type { AppNotification, Language, Role, User } from '../types'
import './StyleGuide.css'

/** Cor do design system: token CSS e valor. */
type Swatch = { token: string; hex: string }

/** Paleta de cores agrupada como no Figma. */
const colorGroups: { title: string; swatches: Swatch[] }[] = [
  {
    title: 'Principais',
    swatches: [
      { token: '--color-primary', hex: '#7A1535' },
      { token: '--color-primary-dark', hex: '#5A0F27' },
      { token: '--color-primary-soft', hex: '#F8E8EE' },
      { token: '--color-primary-subtle', hex: '#FCF7F9' },
      { token: '--color-primary-muted', hex: '#7A1535 · 80%' },
      { token: '--color-primary-border', hex: '#7A1535 · 45%' },
    ],
  },
  {
    title: 'Semânticas',
    swatches: [
      { token: '--color-success', hex: '#16A34A' },
      { token: '--color-success-soft', hex: '#E8F6EE' },
      { token: '--color-warning', hex: '#B45309' },
      { token: '--color-warning-soft', hex: '#FEF4E4' },
      { token: '--color-danger', hex: '#DC2626' },
      { token: '--color-danger-soft', hex: '#FDECEC' },
      { token: '--color-info', hex: '#2563EB' },
      { token: '--color-info-soft', hex: '#EAF1FE' },
      { token: '--color-accent', hex: '#6A1B9A' },
      { token: '--color-accent-soft', hex: '#F3E8FA' },
    ],
  },
  {
    title: 'Neutras',
    swatches: [
      { token: '--color-white', hex: '#FFFFFF' },
      { token: '--color-gray-50', hex: '#F8F9FC' },
      { token: '--color-gray-100', hex: '#F3F4F6' },
      { token: '--color-gray-150', hex: '#EDF1F5' },
      { token: '--color-gray-200', hex: '#E5E7EB' },
      { token: '--color-gray-300', hex: '#D1D5DB' },
      { token: '--color-gray-400', hex: '#9CA3AF' },
      { token: '--color-gray-500', hex: '#6B7280' },
      { token: '--color-gray-700', hex: '#374151' },
      { token: '--color-gray-900', hex: '#111827' },
      { token: '--color-overlay', hex: '#111827 · 55%' },
    ],
  },
]

/** Exemplos da escala tipográfica. */
const typeSamples = [
  { el: 'h1', text: 'Olá, João', spec: 'Poppins Bold 28 · #111827', figma: 'Poppins|700|28|#111827' },
  { el: 'h2', text: 'Inscrição confirmada!', spec: 'Poppins Bold 22 · #111827', figma: 'Poppins|700|22|#111827' },
  { el: 'h3', text: 'Os teus próximos eventos', spec: 'Poppins SemiBold 16 · #111827', figma: 'Poppins|600|16|#111827' },
  { el: 'h4', text: 'Palestra: Empreendedorismo Tech', spec: 'Poppins SemiBold 15 · #111827', figma: 'Poppins|600|15|#111827' },
  { el: 'p', cls: 'sg-text-subtitle', text: 'Engenharia Informática · 2.º ano', spec: 'Inter Regular 14 · #6B7280', figma: 'Inter|400|14|#6B7280' },
  { el: 'p', cls: 'sg-text-item', text: 'Workshop de Inteligência Artificial', spec: 'Inter SemiBold 14 · #111827', figma: 'Inter|600|14|#111827' },
  { el: 'p', cls: 'sg-text-nav', text: 'Agenda Académica', spec: 'Inter Regular 14 · #374151', figma: 'Inter|400|14|#374151' },
  { el: 'p', cls: 'sg-text-meta', text: '15/03/2027 · 14:00 · Auditório Principal', spec: 'Inter Regular 12 · #6B7280', figma: 'Inter|400|12|#6B7280' },
  { el: 'p', cls: 'sg-text-hint', text: 'Com base em: Tecnologia, Empreendedorismo', spec: 'Inter Medium 12 · #6B7280', figma: 'Inter|500|12|#6B7280' },
  { el: 'p', cls: 'sg-text-link', text: 'Ver agenda', spec: 'Inter Medium 12 · #7A1535', figma: 'Inter|500|12|#7A1535' },
] as const

/** Dados de exemplo usados nas demonstrações de componentes abaixo. */
const badgeSamples: { label: string; tone: BadgeTone; figma: string }[] = [
  { label: 'Publicado', tone: 'success', figma: 'Inter|600|11|#16A34A|#E8F6EE' },
  { label: 'Rascunho', tone: 'warning', figma: 'Inter|600|11|#B45309|#FEF4E4' },
  { label: 'Inativo', tone: 'danger', figma: 'Inter|600|11|#DC2626|#FDECEC' },
  { label: 'Nova', tone: 'accent', figma: 'Inter|600|11|#6A1B9A|#F3E8FA' },
  { label: 'Check-in feito', tone: 'info', figma: 'Inter|600|11|#2563EB|#EAF1FE' },
]

// Estados de inscrição reais, com os mesmos rótulos e cores usados na app.
const registrationSamples = (['confirmada', 'pendente', 'cancelada'] as const).map((status) => ({
  status,
  ...REGISTRATION_STATUS[status],
}))

const typeChips: { label: string; tone: ChipTone }[] = [
  { label: 'Perfil: Estudante', tone: 'primary' },
  { label: 'Workshop', tone: 'info' },
  { label: 'Grupo de estudo', tone: 'accent' },
  { label: 'Desportiva', tone: 'success' },
  { label: 'Cultural', tone: 'warning' },
]

const kpiSamples = [
  { label: 'Utilizadores ativos', value: '4.812', note: '+126 este mês' },
  { label: 'Eventos este mês', value: '23', note: '5 a aguardar aprovação' },
  { label: 'Inscrições pendentes', value: '37', note: 'em 8 eventos' },
  { label: 'Oportunidades ativas', value: '14', note: '3 terminam esta semana' },
]

const roleOptions = [
  { value: 'estudante', label: 'Estudante' },
  { value: 'organizador', label: 'Organizador' },
  { value: 'admin', label: 'Administrador' },
]

const yearOptions = ['1', '2', '3', '4', '5'].map((year) => ({ value: year, label: `${year}.º ano` }))

const notificationToggles = ['Novas inscrições', 'Decisões da administração', 'Lembretes de validação']

const checklistItems = ['Título e tipo', 'Data válida', 'Local disponível']

const exportFormats = ['Excel (.xlsx)', 'CSV', 'PDF']

const filterOptions = ['Todos', 'Workshops', 'Palestras', 'Jornadas científicas', 'Culturais', 'Desportivas']

const buttonSamples: { variant: ButtonVariant; label: string; spec: string }[] = [
  { variant: 'primary', label: 'Inscrever-me no evento', spec: 'Primário' },
  { variant: 'secondary', label: 'Adicionar ao calendário', spec: 'Secundário' },
  { variant: 'link', label: 'Ver agenda', spec: 'Link' },
  { variant: 'danger', label: 'Cancelar evento', spec: 'Perigo' },
]

const buttonRows: { title: string; size: ButtonSize; disabled: boolean }[] = [
  { title: 'Normal · 14px · 10/16', size: 'md', disabled: false },
  { title: 'Pequeno · 12px · 6/10', size: 'sm', disabled: false },
  { title: 'Desativado · 50%', size: 'md', disabled: true },
]

const radii = ['xs', 'sm', 'md', 'input', 'lg', 'xl', 'full']
const spaces = ['0-5', '1', '1-5', '2', '2-5', '3', '4', '5', '6', '8', '10', '12']
const shadows = ['card', 'toast', 'modal']

const userColumns: TableColumn<User>[] = [
  { key: 'name', header: 'Nome', render: (user) => user.name, width: 170, emphasis: true },
  { key: 'email', header: 'Email', render: (user) => user.email, width: 200 },
  { key: 'role', header: 'Papel', render: (user) => ROLE_LABELS[user.role], width: 170 },
  {
    key: 'course',
    header: 'Curso / Serviço',
    render: (user) =>
      user.role === 'estudante' ? `${user.course.replace(/^Engenharia /, 'Eng. ')} · ${user.year}.º ano` : user.entity,
    width: 186,
  },
  {
    key: 'status',
    header: 'Estado',
    render: (user) => <Badge tone={USER_STATUS[user.status].tone}>{USER_STATUS[user.status].label}</Badge>,
    width: 150,
  },
]

const roleTabs: { value: 'todos' | Role; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'estudante', label: 'Estudantes' },
  { value: 'organizador', label: 'Organizadores' },
  { value: 'admin', label: 'Administradores' },
]

/** Demonstração da tabela com separadores e pesquisa. */
function UsersTableDemo() {
  const toast = useToast()
  const [users, setUsers] = useState<User[] | null>(null)
  const [roleTab, setRoleTab] = useState('todos')

  // Carrega os utilizadores uma vez; `active` evita atualizar o estado depois de sair da página.
  useEffect(() => {
    let active = true
    loadDb().then((db) => {
      if (active) setUsers(db.users)
    })
    return () => {
      active = false
    }
  }, [])

  if (!users) return <p className="sg-spec">A carregar utilizadores…</p>

  // Filtra pelo separador escolhido.
  const visible = roleTab === 'todos' ? users : users.filter((user) => user.role === roleTab)
  const tabItems = roleTabs.map((tab) => ({
    ...tab,
    count: tab.value === 'todos' ? users.length : users.filter((user) => user.role === tab.value).length,
  }))

  const toggleStatus = (target: User) => {
    const status = target.status === 'inativo' ? 'ativo' : 'inativo'
    // Demonstração: altera só o estado local, sem gravar nos dados.
    setUsers(users.map((user) => (user.id === target.id ? { ...user, status } : user)))
    toast.info(`${target.name} ${status === 'ativo' ? 'reativado' : 'desativado'}`)
  }

  return (
    <Tabs label="Filtrar utilizadores por papel" items={tabItems} value={roleTab} onChange={setRoleTab}>
      <Table
        caption="Utilizadores da plataforma"
        columns={userColumns}
        rows={visible}
        getRowKey={(user) => user.id}
        emptyMessage="Não há utilizadores neste separador."
        actions={(user) => (
          <>
            <Button variant="link" size="sm" onClick={() => toast.info(`Editar ${user.name}`)}>
              Editar
            </Button>
            <Button variant="link" size="sm" onClick={() => toggleStatus(user)}>
              {user.status === 'inativo' ? 'Reativar' : 'Desativar'}
            </Button>
          </>
        )}
      />
    </Tabs>
  )
}

/** Demonstração da barra superior. */
function TopbarDemo() {
  const toast = useToast()
  const [user, setUser] = useState<User | null>(null)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [language, setLanguage] = useState<Language>('pt')

  useEffect(() => {
    let active = true
    loadDb().then((db) => {
      if (!active) return
      // Usa a conta de estudante de exemplo do seed.
      const student = db.users.find((item) => item.id === 'u-estudante') ?? null
      setUser(student)
      setNotifications(db.notifications.filter((item) => item.userId === 'u-estudante'))
      if (student?.language) setLanguage(student.language)
    })
    return () => {
      active = false
    }
  }, [])

  if (!user) return <p className="sg-spec">A carregar utilizador…</p>

  const unread = notifications.filter((item) => !item.read).length

  return (
    <div className="sg-topbar-frame">
      <Topbar
        user={user}
        unreadCount={unread}
        language={language}
        onLanguageChange={(value) => {
          setLanguage(value)
          toast.info(value === 'pt' ? 'Idioma: Português' : 'Language: English')
        }}
        onSearch={(query) => toast.info(query ? `Pesquisar: “${query}”` : 'Escreve algo para pesquisar')}
        onNotificationsClick={() => {
          setNotifications(notifications.map((item) => ({ ...item, read: true })))
          toast.success('Notificações marcadas como lidas')
        }}
      />
    </div>
  )
}

/** Contas de demonstração usadas para testar o login. */
const demoAccounts: { label: string; email: string }[] = [
  { label: 'João · Estudante', email: 'joao.martins@upb.pt' },
  { label: 'Marta · Organizadora', email: 'marta.lopes@upb.pt' },
  { label: 'Ana · Administradora', email: 'ana.ribeiro@upb.pt' },
]

/** Demonstração do login e logout com as contas de demonstração. */
function SessionDemo() {
  const navigate = useNavigate()
  const toast = useToast()
  const { user, status, login, logout } = useSession()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)

  const enter = async (value: string) => {
    setBusy(true)
    setError(undefined)
    try {
      // Inicia sessão a sério e abre a página inicial do perfil da conta.
      const account = await login(value)
      toast.success(`Sessão iniciada como ${account.name}`)
      navigate(ROLE_HOME[account.role])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="sg-stack" data-session-status={status}>
      <p className="sg-text-item">
        {status === 'loading'
          ? 'A verificar sessão…'
          : user
            ? `Sessão ativa: ${user.name} (${ROLE_LABELS[user.role]})`
            : 'Sem sessão iniciada'}
      </p>
      {user ? (
        <div className="sg-row-wrap">
          <Link className="btn btn--primary btn--md" to={ROLE_HOME[user.role]}>
            Abrir a minha área
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              logout()
              toast.info('Sessão terminada')
            }}
          >
            Sair
          </Button>
        </div>
      ) : (
        <>
          <div className="sg-row-wrap">
            {demoAccounts.map((account) => (
              <Button key={account.email} variant="secondary" disabled={busy} onClick={() => enter(account.email)}>
                Entrar como {account.label}
              </Button>
            ))}
          </div>
          <form
            className="sg-session-form"
            onSubmit={(event) => {
              event.preventDefault()
              enter(email)
            }}
          >
            <Input
              label="Ou entra com outro email"
              type="email"
              placeholder="nome.apelido@upb.pt"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={error}
            />
            <Button type="submit" disabled={busy}>
              Entrar
            </Button>
          </form>
        </>
      )}
    </Card>
  )
}

const sidebarRoles: Role[] = ['estudante', 'organizador', 'admin']

/** Guia de estilos: tokens (cores, tipografia, espaçamentos) e todos os componentes de UI com as suas variantes. */
function StyleGuide() {
  const toast = useToast()
  const [filter, setFilter] = useState('Todos')
  const [email, setEmail] = useState('rita.alves@gmail.com')
  const [toggles, setToggles] = useState<Record<string, boolean>>({ 'Novas inscrições': true, 'Decisões da administração': false, 'Lembretes de validação': true })
  const [checks, setChecks] = useState<Record<string, boolean>>({ 'Título e tipo': true, 'Data válida': false, 'Local disponível': true })
  const [format, setFormat] = useState('Excel (.xlsx)')
  const [modalOpen, setModalOpen] = useState(false)
  const [modalResult, setModalResult] = useState('Nenhuma ação ainda')
  // Exemplo de validação ao vivo para o campo de email.
  const emailError = email.trim().toLowerCase().endsWith('@upb.pt') ? undefined : 'Erro: use um email @upb.pt'

  return (
    <main className="sg">
      <header className="sg-header">
        <h1>Guia de estilo</h1>
        <p className="sg-text-subtitle">Página temporária para comparar os tokens com o Figma (EST-01 · Página inicial)</p>
      </header>

      <section className="sg-section">
        <h3>Sessão</h3>
        <SessionDemo />
      </section>

      <section className="sg-section">
        <h3>Tipografia</h3>
        <div className="sg-card sg-type-list">
          {typeSamples.map((s) => {
            const Tag = s.el
            return (
              <div className="sg-type-row" key={s.text}>
                <Tag className={'cls' in s ? s.cls : undefined} data-figma={s.figma}>
                  {s.text}
                </Tag>
                <span className="sg-spec">{s.spec}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="sg-section">
        <h3>Cores</h3>
        {colorGroups.map((group) => (
          <div key={group.title} className="sg-color-group">
            <h4>{group.title}</h4>
            <div className="sg-swatches">
              {group.swatches.map((s) => (
                <div className="sg-swatch" key={s.token}>
                  <div className="sg-swatch-color" style={{ background: `var(${s.token})` }} data-token={s.token} />
                  <code>{s.token}</code>
                  <span className="sg-spec">{s.hex}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="sg-section">
        <h3>Badges</h3>
        <div className="sg-card sg-stack">
          <div className="sg-row-wrap">
            <span className="sg-spec sg-row-label">Cores</span>
            {badgeSamples.map((b) => (
              <Badge key={b.label} tone={b.tone} data-figma={b.figma}>
                {b.label}
              </Badge>
            ))}
          </div>
          <div className="sg-row-wrap">
            <span className="sg-spec sg-row-label">Inscrições</span>
            {registrationSamples.map((r) => (
              <Badge key={r.status} tone={r.tone} data-status={r.status}>
                {r.label}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      <section className="sg-section">
        <h3>Chips</h3>
        <div className="sg-card sg-stack">
          <div className="sg-row-wrap">
            <span className="sg-spec sg-row-label">Filtros</span>
            {filterOptions.map((option) => (
              <Chip key={option} active={filter === option} onClick={() => setFilter(option)}>
                {option}
              </Chip>
            ))}
          </div>
          <div className="sg-row-wrap">
            <span className="sg-spec sg-row-label">Por tipo</span>
            {typeChips.map((c) => (
              <Chip key={c.label} tone={c.tone}>
                {c.label}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      <section className="sg-section">
        <h3>Cards</h3>
        <div className="kpi-grid">
          {kpiSamples.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} note={k.note} />
          ))}
        </div>
      </section>

      <section className="sg-section">
        <h3>Campos de formulário</h3>
        <Card className="sg-form-grid">
          <Input label="Nome completo" required defaultValue="Rita Alves" />
          <Input
            label="Email institucional"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            data-error-sample
          />
          <Select label="Papel" required options={roleOptions} defaultValue="organizador" />
          <Select label="Ano" options={yearOptions} placeholder="Selecionar ano" defaultValue="" hint="Só para estudantes" />
          <Textarea
            label="Descrição"
            required
            className="sg-form-wide"
            defaultValue="Estágio curricular de 6 meses na área de desenvolvimento web."
          />
          <Input label="Número de estudante" placeholder="Ex.: 20231234" />
          <Input label="Departamento" defaultValue="Serviços Académicos" disabled />
        </Card>
      </section>

      <section className="sg-section">
        <h3>Toggle, Checkbox e Radio</h3>
        <Card className="sg-choice-grid">
          <div className="sg-stack">
            <span className="sg-spec">Toggle</span>
            {notificationToggles.map((name) => (
              <Toggle
                key={name}
                label={name}
                checked={toggles[name]}
                onChange={(e) => setToggles({ ...toggles, [name]: e.target.checked })}
              />
            ))}
            <Toggle label="Desativado" disabled />
          </div>
          <div className="sg-stack">
            <span className="sg-spec">Checkbox</span>
            {checklistItems.map((name) => (
              <Checkbox
                key={name}
                label={name}
                checked={checks[name]}
                onChange={(e) => setChecks({ ...checks, [name]: e.target.checked })}
              />
            ))}
            <Checkbox label="Desativado" disabled defaultChecked />
          </div>
          <div className="sg-stack" role="radiogroup" aria-label="Formato de exportação">
            <span className="sg-spec">Radio</span>
            {exportFormats.map((name) => (
              <Radio
                key={name}
                name="formato"
                label={name}
                value={name}
                checked={format === name}
                onChange={() => setFormat(name)}
              />
            ))}
            <Radio name="formato-off" label="Desativado" disabled />
          </div>
        </Card>
      </section>

      <section className="sg-section">
        <h3>Modal</h3>
        <Card className="sg-row-wrap">
          <Button onClick={() => setModalOpen(true)}>Abrir modal de teste</Button>
          <span className="sg-spec" data-modal-result>
            {modalResult}
          </span>
        </Card>
        <Modal
          open={modalOpen}
          onClose={() => {
            setModalOpen(false)
            setModalResult('Fechado sem alterações')
          }}
          icon="!"
          title="Cancelar evento?"
          description="O evento “Workshop de Inteligência Artificial” (15/03/2027 · 14:00) passa a cancelado e deixa de aceitar inscrições. Esta ação não pode ser desfeita."
          actions={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setModalOpen(false)
                  setModalResult('Evento mantido')
                }}
              >
                Manter evento
              </Button>
              <Button
                onClick={() => {
                  setModalOpen(false)
                  setModalResult('Evento cancelado')
                  toast.success('Evento cancelado e inscritos notificados')
                }}
              >
                Sim, cancelar evento
              </Button>
            </>
          }
        >
          <Textarea
            label="Motivo do cancelamento"
            required
            rows={3}
            defaultValue="Indisponibilidade do orador convidado. O workshop será reagendado e a nova data será comunicada."
          />
          <Checkbox label="Notificar inscritos (120) por email e na app" defaultChecked />
          <Checkbox label="Incluir motivo na notificação" defaultChecked />
        </Modal>
      </section>

      <section className="sg-section">
        <h3>Toast</h3>
        <Card className="sg-row-wrap">
          <Button onClick={() => toast.success('Inscrição confirmada no Workshop de IA')}>Mostrar sucesso</Button>
          <Button variant="secondary" onClick={() => toast.info('Evento adicionado ao teu calendário')}>
            Mostrar info
          </Button>
          <span className="sg-spec">Desaparece sozinho após 3 segundos</span>
        </Card>
      </section>

      <section className="sg-section">
        <h3>Tabela e separadores · Utilizadores</h3>
        <UsersTableDemo />
      </section>

      <section className="sg-section">
        <h3>Topbar</h3>
        <TopbarDemo />
      </section>

      <section className="sg-section">
        <h3>Sidebar</h3>
        <div className="sg-sidebars">
          {sidebarRoles.map((role) => (
            <div key={role} className="sg-sidebar-frame" data-role={role}>
              <Routes location={ROLE_HOME[role]}>
                <Route path="*" element={<Sidebar role={role} onLogout={() => toast.info('Sessão terminada')} />} />
              </Routes>
            </div>
          ))}
        </div>
      </section>

      <section className="sg-section">
        <h3>Botões</h3>
        <div className="sg-card sg-button-grid">
          <span />
          {buttonSamples.map((b) => (
            <span key={b.variant} className="sg-spec">{b.spec}</span>
          ))}
          {buttonRows.map((row) => (
            <div key={row.title} className="sg-button-row">
              <span className="sg-spec">{row.title}</span>
              {buttonSamples.map((b) => (
                <div key={b.variant}>
                  <Button variant={b.variant} size={row.size} disabled={row.disabled} data-variant={b.variant} data-size={row.size}>
                    {b.label}
                  </Button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="sg-section">
        <h3>Navegação</h3>
        <div className="sg-card sg-row-wrap">
          <span className="sg-nav sg-nav-active">Página inicial</span>
          <span className="sg-nav">Agenda Académica</span>
        </div>
      </section>

      <section className="sg-section">
        <h3>Card de referência</h3>
        <Card className="sg-reference-card" data-card>
          <h3>Os teus próximos eventos</h3>
          <div className="sg-event">
            <div>
              <p className="sg-text-item">Workshop de Inteligência Artificial</p>
              <p className="sg-text-meta">15/03/2027 · 14:00 · Auditório Principal</p>
            </div>
            <Badge tone="success">Inscrito</Badge>
          </div>
        </Card>
      </section>

      <section className="sg-section">
        <h3>Raios</h3>
        <div className="sg-row-wrap">
          {radii.map((r) => (
            <div key={r} className="sg-token-demo">
              <div className="sg-radius-box" style={{ borderRadius: `var(--radius-${r})` }} />
              <code>--radius-{r}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="sg-section">
        <h3>Espaços (grelha de 8)</h3>
        <div className="sg-card sg-space-list">
          {spaces.map((s) => (
            <div key={s} className="sg-space-row">
              <code>--space-{s}</code>
              <div className="sg-space-bar" style={{ width: `var(--space-${s})` }} />
            </div>
          ))}
        </div>
      </section>

      <section className="sg-section">
        <h3>Sombras</h3>
        <div className="sg-row-wrap">
          {shadows.map((s) => (
            <div key={s} className="sg-shadow-box" style={{ boxShadow: `var(--shadow-${s})` }}>
              <code>--shadow-{s}</code>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

export default StyleGuide
