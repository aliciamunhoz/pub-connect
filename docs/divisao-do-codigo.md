# Divisão do código para estudo

O projeto foi dividido por **funcionalidade**, não por perfil: cada pessoa estuda uma área do princípio ao fim (página → componentes → regras em `src/data/` → gravação), mesmo que essa área apareça em mais de um perfil. Assim cada pessoa consegue explicar uma funcionalidade completa na apresentação.

A carga foi equilibrada pelo número de linhas. O CSS conta menos (é mais rápido de ler) e os ficheiros gerados com desenhos do mapa quase não contam.

## Resumo

| Ordem | Responsável | Tema | Ficheiros | Linhas TS/TSX | Linhas CSS |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | Elias | Design system | 39 | 1645 | 1371 |
| 2 | Hirondina | Páginas iniciais e resumo do que foi gravado | 12 | 1757 | 442 |
| 3 | Freixo | Eventos do estudante, certificados e oportunidades | 43 | 3556 | 1700 |
| 4 | Kevin | Utilizadores, pedidos de permissão e notificações | 23 | 3629 | 702 |
| 5 | Francisco | Admin: eventos e grupos | 21 | 3319 | 371 |
| 6 | Florencio | Grupos e núcleos | 19 | 3306 | 1099 |
| 7 | Leandro | Eventos do organizador e participantes | 23 | 3589 | 1046 |
| 8 | Alícia | Base da app: arranque, rotas, dados, sessão, login e perfis | 46 | 3649 | 1071 |
| 9 | Fabio | Mapa do campus e planta da ESTiG | 24 | 2417 | 1172 |

## O que todos devem conhecer

Antes de começar a sua parte, cada pessoa deve ler por alto estes pontos (a pessoa 8 explica-os em detalhe):

- `src/types.ts`: os tipos dos dados (`AppData`, `User`, `AcademicEvent`, `Group`, …). Basta ler os tipos usados na sua área.
- `src/data/store.ts`: só as funções `loadDb` e `saveDb`, que todas as áreas usam para ler e gravar.
- `src/routeTable.ts`: a lista de páginas de cada perfil, para encontrar a página certa.
- O padrão que se repete em todas as áreas: **página** (`src/pages/`) → **componentes** (`src/components/`) → **regras e gravação** (`src/data/`).

## Ordem sugerida para a apresentação

A apresentação começa pela visão geral, para o público perceber o resto.

1. Pessoa 8 — visão geral, arquitetura e login
2. Pessoa 1 — design system
3. Pessoa 2 — painéis iniciais e resumo do que foi gravado
4. Pessoa 3 — o estudante: agenda, eventos, certificados e oportunidades
5. Pessoa 6 — grupos e núcleos
6. Pessoa 7 — o organizador: eventos e participantes
7. Pessoa 5 — o admin: eventos e grupos
8. Pessoa 4 — utilizadores, permissões e notificações
9. Pessoa 9 — mapa do campus e planta da ESTiG (bom para fechar, é a parte mais visual)

## Pessoa 1 — Design system

Os componentes visuais reutilizados em toda a app (botões, campos, tabelas, modais, toasts), as cores e espaçamentos (tokens) e a página de guia de estilo que os mostra a todos.

**Pontos a explicar na apresentação**

- Os tokens de `tokens.css` e como mudam a app inteira
- Um componente simples (`Button`) e um complexo (`Modal` ou `Table`)
- Os campos de formulário partilhados (`Field`, `Input`, `Select`, `fieldProps.ts`)
- A página `StyleGuide` como catálogo dos componentes

**Ordem de leitura sugerida:** Começa por `tokens.css` e `global.css`, depois os componentes de `ui/` do mais simples para o mais complexo, e termina na `StyleGuide`.

| Ficheiro | Linhas |
| --- | ---: |
| [src/components/ui/Badge.css](../src/components/ui/Badge.css) | 36 |
| [src/components/ui/Badge.tsx](../src/components/ui/Badge.tsx) | 20 |
| [src/components/ui/Button.css](../src/components/ui/Button.css) | 89 |
| [src/components/ui/Button.tsx](../src/components/ui/Button.tsx) | 24 |
| [src/components/ui/Card.css](../src/components/ui/Card.css) | 10 |
| [src/components/ui/Card.tsx](../src/components/ui/Card.tsx) | 16 |
| [src/components/ui/Checkbox.tsx](../src/components/ui/Checkbox.tsx) | 22 |
| [src/components/ui/Chip.css](../src/components/ui/Chip.css) | 69 |
| [src/components/ui/Chip.tsx](../src/components/ui/Chip.tsx) | 36 |
| [src/components/ui/Choice.css](../src/components/ui/Choice.css) | 57 |
| [src/components/ui/Field.css](../src/components/ui/Field.css) | 105 |
| [src/components/ui/Field.tsx](../src/components/ui/Field.tsx) | 41 |
| [src/components/ui/Input.tsx](../src/components/ui/Input.tsx) | 31 |
| [src/components/ui/KpiCard.css](../src/components/ui/KpiCard.css) | 31 |
| [src/components/ui/KpiCard.tsx](../src/components/ui/KpiCard.tsx) | 27 |
| [src/components/ui/Modal.css](../src/components/ui/Modal.css) | 87 |
| [src/components/ui/Modal.tsx](../src/components/ui/Modal.tsx) | 96 |
| [src/components/ui/Radio.tsx](../src/components/ui/Radio.tsx) | 22 |
| [src/components/ui/SearchField.css](../src/components/ui/SearchField.css) | 57 |
| [src/components/ui/SearchField.tsx](../src/components/ui/SearchField.tsx) | 33 |
| [src/components/ui/SegmentedControl.css](../src/components/ui/SegmentedControl.css) | 35 |
| [src/components/ui/SegmentedControl.tsx](../src/components/ui/SegmentedControl.tsx) | 52 |
| [src/components/ui/Select.tsx](../src/components/ui/Select.tsx) | 43 |
| [src/components/ui/Table.css](../src/components/ui/Table.css) | 88 |
| [src/components/ui/Table.tsx](../src/components/ui/Table.tsx) | 88 |
| [src/components/ui/Tabs.css](../src/components/ui/Tabs.css) | 48 |
| [src/components/ui/Tabs.tsx](../src/components/ui/Tabs.tsx) | 83 |
| [src/components/ui/Textarea.tsx](../src/components/ui/Textarea.tsx) | 30 |
| [src/components/ui/Toast.css](../src/components/ui/Toast.css) | 97 |
| [src/components/ui/Toast.tsx](../src/components/ui/Toast.tsx) | 43 |
| [src/components/ui/Toggle.css](../src/components/ui/Toggle.css) | 63 |
| [src/components/ui/Toggle.tsx](../src/components/ui/Toggle.tsx) | 23 |
| [src/components/ui/fieldProps.ts](../src/components/ui/fieldProps.ts) | 29 |
| [src/components/ui/status.ts](../src/components/ui/status.ts) | 55 |
| [src/styles/global.css](../src/styles/global.css) | 98 |
| [src/styles/tokens.css](../src/styles/tokens.css) | 117 |
| [src/pages/StyleGuide.css](../src/pages/StyleGuide.css) | 284 |
| [src/pages/StyleGuide.tsx](../src/pages/StyleGuide.tsx) | 726 |
| [src/utils/format.ts](../src/utils/format.ts) | 105 |

## Pessoa 2 — Páginas iniciais e resumo do que foi gravado

As páginas iniciais (painéis) dos três perfis, que juntam os componentes do design system com os dados de cada perfil, e o resumo que aparece depois de gravar um formulário.

**Pontos a explicar na apresentação**

- O painel do estudante (`paginaInicial.ts`): próximos eventos e últimas notificações
- O painel do organizador (`painelOrganizador.ts`)
- O painel do admin (`painelAdmin.ts`): indicadores e pendentes
- O resumo do que foi gravado (`resumos.ts` e `SavedSummary`)

**Ordem de leitura sugerida:** Começa pela `HomePage` do estudante e `paginaInicial.ts`, depois organizador e admin com os seus ficheiros de dados, e termina em `resumos.ts` e `SavedSummary`.

| Ficheiro | Linhas |
| --- | ---: |
| [src/components/ui/SavedSummary.css](../src/components/ui/SavedSummary.css) | 72 |
| [src/components/ui/SavedSummary.tsx](../src/components/ui/SavedSummary.tsx) | 78 |
| [src/data/resumos.ts](../src/data/resumos.ts) | 298 |
| [src/components/home/Home.css](../src/components/home/Home.css) | 303 |
| [src/components/home/LatestNotificationsCard.tsx](../src/components/home/LatestNotificationsCard.tsx) | 71 |
| [src/pages/estudante/HomePage.tsx](../src/pages/estudante/HomePage.tsx) | 212 |
| [src/data/paginaInicial.ts](../src/data/paginaInicial.ts) | 142 |
| [src/pages/organizador/HomePage.tsx](../src/pages/organizador/HomePage.tsx) | 130 |
| [src/data/painelOrganizador.ts](../src/data/painelOrganizador.ts) | 168 |
| [src/pages/admin/HomePage.css](../src/pages/admin/HomePage.css) | 67 |
| [src/pages/admin/HomePage.tsx](../src/pages/admin/HomePage.tsx) | 286 |
| [src/data/painelAdmin.ts](../src/data/painelAdmin.ts) | 372 |

## Pessoa 3 — Eventos do estudante, certificados e oportunidades

O que o estudante vê e faz: agenda em lista e calendário, detalhe de um evento, inscrição, as suas participações e certificados. Inclui as oportunidades (estudante e gestão no admin) e a emissão de certificados pelo organizador, para mostrar o certificado dos dois lados.

**Pontos a explicar na apresentação**

- Agenda: filtros e vista de calendário
- Inscrição num evento e lista de espera (`estudante.ts`, `useEventRegistration`)
- Certificados: o organizador emite e o estudante vê
- Oportunidades: candidatar e guardar; o admin cria e publica

**Ordem de leitura sugerida:** Começa por `agenda.ts` e `AgendaPage`, depois `EventDetailPage` e `estudante.ts`, a seguir participações e certificados, e por fim as oportunidades.

| Ficheiro | Linhas |
| --- | ---: |
| [src/components/events/AgendaCalendar.css](../src/components/events/AgendaCalendar.css) | 133 |
| [src/components/events/AgendaCalendar.tsx](../src/components/events/AgendaCalendar.tsx) | 106 |
| [src/components/events/AgendaView.css](../src/components/events/AgendaView.css) | 110 |
| [src/components/events/AgendaView.tsx](../src/components/events/AgendaView.tsx) | 154 |
| [src/components/events/DateBlock.css](../src/components/events/DateBlock.css) | 25 |
| [src/components/events/DateBlock.tsx](../src/components/events/DateBlock.tsx) | 25 |
| [src/components/events/EventCard.css](../src/components/events/EventCard.css) | 89 |
| [src/components/events/EventCard.tsx](../src/components/events/EventCard.tsx) | 48 |
| [src/components/events/EventDetailView.css](../src/components/events/EventDetailView.css) | 285 |
| [src/components/events/EventDetailView.tsx](../src/components/events/EventDetailView.tsx) | 127 |
| [src/components/events/EventRow.css](../src/components/events/EventRow.css) | 101 |
| [src/components/events/EventRow.tsx](../src/components/events/EventRow.tsx) | 33 |
| [src/components/events/RegistrationDialog.tsx](../src/components/events/RegistrationDialog.tsx) | 57 |
| [src/components/events/ShareEventCard.tsx](../src/components/events/ShareEventCard.tsx) | 58 |
| [src/components/events/useEventRegistration.ts](../src/components/events/useEventRegistration.ts) | 48 |
| [src/data/agenda.ts](../src/data/agenda.ts) | 90 |
| [src/data/calendarioAgenda.ts](../src/data/calendarioAgenda.ts) | 142 |
| [src/utils/calendar.ts](../src/utils/calendar.ts) | 61 |
| [src/pages/estudante/AgendaPage.tsx](../src/pages/estudante/AgendaPage.tsx) | 64 |
| [src/pages/estudante/EventDetailPage.tsx](../src/pages/estudante/EventDetailPage.tsx) | 118 |
| [src/pages/estudante/ParticipationsPage.css](../src/pages/estudante/ParticipationsPage.css) | 54 |
| [src/pages/estudante/ParticipationsPage.tsx](../src/pages/estudante/ParticipationsPage.tsx) | 284 |
| [src/pages/estudante/CertificatePage.css](../src/pages/estudante/CertificatePage.css) | 310 |
| [src/pages/estudante/CertificatePage.tsx](../src/pages/estudante/CertificatePage.tsx) | 133 |
| [src/data/participacoes.ts](../src/data/participacoes.ts) | 73 |
| [src/data/estudante.ts](../src/data/estudante.ts) | 296 |
| [src/pages/organizador/AgendaPage.tsx](../src/pages/organizador/AgendaPage.tsx) | 41 |
| [src/components/opportunities/ApplyDialog.tsx](../src/components/opportunities/ApplyDialog.tsx) | 40 |
| [src/components/opportunities/useOpportunityActions.ts](../src/components/opportunities/useOpportunityActions.ts) | 53 |
| [src/pages/estudante/OpportunitiesPage.css](../src/pages/estudante/OpportunitiesPage.css) | 230 |
| [src/pages/estudante/OpportunitiesPage.tsx](../src/pages/estudante/OpportunitiesPage.tsx) | 216 |
| [src/pages/estudante/OpportunityDetailPage.css](../src/pages/estudante/OpportunityDetailPage.css) | 157 |
| [src/pages/estudante/OpportunityDetailPage.tsx](../src/pages/estudante/OpportunityDetailPage.tsx) | 152 |
| [src/data/oportunidades.ts](../src/data/oportunidades.ts) | 118 |
| [src/pages/admin/OpportunitiesPage.tsx](../src/pages/admin/OpportunitiesPage.tsx) | 154 |
| [src/pages/admin/CreateOpportunityPage.css](../src/pages/admin/CreateOpportunityPage.css) | 28 |
| [src/pages/admin/CreateOpportunityPage.tsx](../src/pages/admin/CreateOpportunityPage.tsx) | 19 |
| [src/pages/admin/EditOpportunityPage.tsx](../src/pages/admin/EditOpportunityPage.tsx) | 24 |
| [src/components/admin/AdminOpportunityForm.tsx](../src/components/admin/AdminOpportunityForm.tsx) | 354 |
| [src/data/formularioOportunidade.ts](../src/data/formularioOportunidade.ts) | 122 |
| [src/data/oportunidadesAdmin.ts](../src/data/oportunidadesAdmin.ts) | 107 |
| [src/pages/organizador/IssueCertificatesPage.css](../src/pages/organizador/IssueCertificatesPage.css) | 178 |
| [src/pages/organizador/IssueCertificatesPage.tsx](../src/pages/organizador/IssueCertificatesPage.tsx) | 239 |

## Pessoa 4 — Utilizadores, pedidos de permissão e notificações

A gestão de utilizadores pelo admin (criar, editar, desativar), os pedidos de permissão para ser organizador, e as notificações dos três perfis: receber, marcar como lidas e enviar.

**Pontos a explicar na apresentação**

- Criar e editar um utilizador: formulário partilhado (`UserFormFields`, `useUserForm`)
- Aprovar ou recusar um pedido de permissão
- Notificações do estudante: ler e preferências
- Enviar uma notificação: organizador para o seu público, admin para todos

**Ordem de leitura sugerida:** Começa por `UsersPage`, `utilizadores.ts` e o formulário de utilizador; depois os pedidos de permissão, e por fim as notificações.

| Ficheiro | Linhas |
| --- | ---: |
| [src/pages/admin/UsersPage.css](../src/pages/admin/UsersPage.css) | 153 |
| [src/pages/admin/UsersPage.tsx](../src/pages/admin/UsersPage.tsx) | 279 |
| [src/pages/admin/CreateUserPage.tsx](../src/pages/admin/CreateUserPage.tsx) | 139 |
| [src/pages/admin/EditUserPage.tsx](../src/pages/admin/EditUserPage.tsx) | 351 |
| [src/components/admin/UserForm.css](../src/components/admin/UserForm.css) | 261 |
| [src/components/admin/UserFormFields.tsx](../src/components/admin/UserFormFields.tsx) | 272 |
| [src/components/admin/useUserForm.ts](../src/components/admin/useUserForm.ts) | 41 |
| [src/data/formularioUtilizador.ts](../src/data/formularioUtilizador.ts) | 352 |
| [src/data/utilizadores.ts](../src/data/utilizadores.ts) | 128 |
| [src/components/admin/DeactivateUserModal.tsx](../src/components/admin/DeactivateUserModal.tsx) | 62 |
| [src/pages/admin/PermissionRequestsPage.tsx](../src/pages/admin/PermissionRequestsPage.tsx) | 252 |
| [src/data/pedidosPermissao.ts](../src/data/pedidosPermissao.ts) | 68 |
| [src/components/admin/RefuseRequestModal.tsx](../src/components/admin/RefuseRequestModal.tsx) | 121 |
| [src/components/admin/AdminModals.css](../src/components/admin/AdminModals.css) | 17 |
| [src/pages/estudante/NotificationsPage.css](../src/pages/estudante/NotificationsPage.css) | 188 |
| [src/pages/estudante/NotificationsPage.tsx](../src/pages/estudante/NotificationsPage.tsx) | 209 |
| [src/data/notificacoes.ts](../src/data/notificacoes.ts) | 115 |
| [src/pages/organizador/CreateNotificationPage.tsx](../src/pages/organizador/CreateNotificationPage.tsx) | 329 |
| [src/data/notificacoesOrganizador.ts](../src/data/notificacoesOrganizador.ts) | 252 |
| [src/pages/admin/NotificationsPage.css](../src/pages/admin/NotificationsPage.css) | 83 |
| [src/pages/admin/NotificationsPage.tsx](../src/pages/admin/NotificationsPage.tsx) | 119 |
| [src/pages/admin/CreateNotificationPage.tsx](../src/pages/admin/CreateNotificationPage.tsx) | 307 |
| [src/data/notificacoesAdmin.ts](../src/data/notificacoesAdmin.ts) | 233 |

## Pessoa 5 — Admin: eventos e grupos

A gestão do administrador sobre eventos (aprovar, editar, ver participantes) e sobre grupos (criar, editar, arquivar).

**Pontos a explicar na apresentação**

- Lista de eventos do admin e filtros
- Aprovar um evento (`admin.ts`)
- Formulário de evento do admin e as suas validações
- Gestão de grupos e arquivar um grupo

**Ordem de leitura sugerida:** Começa por `EventsPage` e `eventosAdmin.ts`, depois `AdminEventForm` e `formularioEventoAdmin.ts`, e a seguir a parte dos grupos. Em `admin.ts`, as funções de locais ficam para a pessoa 9 (mapa).

| Ficheiro | Linhas |
| --- | ---: |
| [src/pages/admin/EventsPage.css](../src/pages/admin/EventsPage.css) | 90 |
| [src/pages/admin/EventsPage.tsx](../src/pages/admin/EventsPage.tsx) | 183 |
| [src/pages/admin/EventDetailPage.tsx](../src/pages/admin/EventDetailPage.tsx) | 218 |
| [src/pages/admin/EventParticipantsPage.css](../src/pages/admin/EventParticipantsPage.css) | 4 |
| [src/pages/admin/EventParticipantsPage.tsx](../src/pages/admin/EventParticipantsPage.tsx) | 193 |
| [src/pages/admin/CreateEventPage.tsx](../src/pages/admin/CreateEventPage.tsx) | 19 |
| [src/pages/admin/EditEventPage.tsx](../src/pages/admin/EditEventPage.tsx) | 40 |
| [src/components/admin/AdminEventForm.css](../src/components/admin/AdminEventForm.css) | 161 |
| [src/components/admin/AdminEventForm.tsx](../src/components/admin/AdminEventForm.tsx) | 563 |
| [src/data/formularioEventoAdmin.ts](../src/data/formularioEventoAdmin.ts) | 373 |
| [src/data/eventosAdmin.ts](../src/data/eventosAdmin.ts) | 68 |
| [src/data/participantesAdmin.ts](../src/data/participantesAdmin.ts) | 76 |
| [src/data/admin.ts](../src/data/admin.ts) | 445 |
| [src/pages/admin/GroupsPage.css](../src/pages/admin/GroupsPage.css) | 116 |
| [src/pages/admin/GroupsPage.tsx](../src/pages/admin/GroupsPage.tsx) | 238 |
| [src/pages/admin/CreateGroupPage.tsx](../src/pages/admin/CreateGroupPage.tsx) | 19 |
| [src/pages/admin/EditGroupPage.tsx](../src/pages/admin/EditGroupPage.tsx) | 24 |
| [src/components/admin/AdminGroupForm.tsx](../src/components/admin/AdminGroupForm.tsx) | 454 |
| [src/data/formularioGrupoAdmin.ts](../src/data/formularioGrupoAdmin.ts) | 285 |
| [src/data/gruposAdmin.ts](../src/data/gruposAdmin.ts) | 56 |
| [src/components/admin/ArchiveGroupModal.tsx](../src/components/admin/ArchiveGroupModal.tsx) | 65 |

## Pessoa 6 — Grupos e núcleos

Os grupos e comunidades: o estudante procura e adere, o organizador cria, edita e gere o grupo (membros, pedidos de adesão, sessões e eventos do núcleo).

**Pontos a explicar na apresentação**

- Lista e detalhe de grupos do estudante, e aderir
- Criar um grupo (o formulário mais longo da app)
- Gerir membros e pedidos de adesão
- Criar um evento dentro de um grupo (`eventosNucleo.ts`)

**Ordem de leitura sugerida:** Começa por `grupos.ts`, `GroupsPage` e `GroupDetailPage`; depois `CreateGroupPage` e `formularioGrupo.ts`, e por fim `ManageGroupPage`, `nucleo.ts` e `eventosNucleo.ts`.

| Ficheiro | Linhas |
| --- | ---: |
| [src/components/groups/GroupCard.css](../src/components/groups/GroupCard.css) | 83 |
| [src/components/groups/GroupCard.tsx](../src/components/groups/GroupCard.tsx) | 39 |
| [src/pages/estudante/GroupsPage.css](../src/pages/estudante/GroupsPage.css) | 103 |
| [src/pages/estudante/GroupsPage.tsx](../src/pages/estudante/GroupsPage.tsx) | 193 |
| [src/pages/estudante/GroupDetailPage.css](../src/pages/estudante/GroupDetailPage.css) | 247 |
| [src/pages/estudante/GroupDetailPage.tsx](../src/pages/estudante/GroupDetailPage.tsx) | 238 |
| [src/data/grupos.ts](../src/data/grupos.ts) | 78 |
| [src/pages/organizador/CreateGroupPage.css](../src/pages/organizador/CreateGroupPage.css) | 164 |
| [src/pages/organizador/CreateGroupPage.tsx](../src/pages/organizador/CreateGroupPage.tsx) | 637 |
| [src/pages/organizador/EditGroupPage.css](../src/pages/organizador/EditGroupPage.css) | 212 |
| [src/pages/organizador/EditGroupPage.tsx](../src/pages/organizador/EditGroupPage.tsx) | 332 |
| [src/pages/organizador/ManageGroupPage.css](../src/pages/organizador/ManageGroupPage.css) | 222 |
| [src/pages/organizador/ManageGroupPage.tsx](../src/pages/organizador/ManageGroupPage.tsx) | 306 |
| [src/pages/organizador/CreateGroupEventPage.css](../src/pages/organizador/CreateGroupEventPage.css) | 68 |
| [src/pages/organizador/CreateGroupEventPage.tsx](../src/pages/organizador/CreateGroupEventPage.tsx) | 329 |
| [src/data/formularioGrupo.ts](../src/data/formularioGrupo.ts) | 270 |
| [src/data/gruposOrganizador.ts](../src/data/gruposOrganizador.ts) | 134 |
| [src/data/nucleo.ts](../src/data/nucleo.ts) | 277 |
| [src/data/eventosNucleo.ts](../src/data/eventosNucleo.ts) | 473 |

## Pessoa 7 — Eventos do organizador e participantes

Como o organizador cria, edita e cancela eventos (com imagem de capa), vê os inscritos, gere os participantes e exporta listas.

**Pontos a explicar na apresentação**

- Criar um evento: formulário, validação (`formularioEvento.ts`) e gravação (`organizador.ts`)
- Upload e recorte da imagem de capa
- Inscritos, presenças e lista de espera
- Exportar participantes para ficheiro (`exportFiles.ts`)

**Ordem de leitura sugerida:** Começa por `organizador.ts` e `MyEventsPage`, depois `CreateEventPage` e `formularioEvento.ts`, `EditEventPage`, e por fim inscritos, participantes e exportação.

| Ficheiro | Linhas |
| --- | ---: |
| [src/data/organizador.ts](../src/data/organizador.ts) | 325 |
| [src/pages/organizador/MyEventsPage.css](../src/pages/organizador/MyEventsPage.css) | 69 |
| [src/pages/organizador/MyEventsPage.tsx](../src/pages/organizador/MyEventsPage.tsx) | 221 |
| [src/pages/organizador/CreateEventPage.css](../src/pages/organizador/CreateEventPage.css) | 264 |
| [src/pages/organizador/CreateEventPage.tsx](../src/pages/organizador/CreateEventPage.tsx) | 477 |
| [src/pages/organizador/EditEventPage.css](../src/pages/organizador/EditEventPage.css) | 192 |
| [src/pages/organizador/EditEventPage.tsx](../src/pages/organizador/EditEventPage.tsx) | 379 |
| [src/pages/organizador/EventDetailPage.tsx](../src/pages/organizador/EventDetailPage.tsx) | 129 |
| [src/data/formularioEvento.ts](../src/data/formularioEvento.ts) | 157 |
| [src/components/events/CoverUploadDialog.css](../src/components/events/CoverUploadDialog.css) | 200 |
| [src/components/events/CoverUploadDialog.tsx](../src/components/events/CoverUploadDialog.tsx) | 305 |
| [src/data/imagemCapa.ts](../src/data/imagemCapa.ts) | 107 |
| [src/components/events/CancelEventModal.css](../src/components/events/CancelEventModal.css) | 10 |
| [src/components/events/CancelEventModal.tsx](../src/components/events/CancelEventModal.tsx) | 122 |
| [src/pages/organizador/EventRegistrantsPage.css](../src/pages/organizador/EventRegistrantsPage.css) | 144 |
| [src/pages/organizador/EventRegistrantsPage.tsx](../src/pages/organizador/EventRegistrantsPage.tsx) | 316 |
| [src/pages/organizador/ParticipantsPage.css](../src/pages/organizador/ParticipantsPage.css) | 110 |
| [src/pages/organizador/ParticipantsPage.tsx](../src/pages/organizador/ParticipantsPage.tsx) | 486 |
| [src/data/participantes.ts](../src/data/participantes.ts) | 92 |
| [src/data/exportarParticipantes.ts](../src/data/exportarParticipantes.ts) | 82 |
| [src/utils/exportFiles.ts](../src/utils/exportFiles.ts) | 271 |
| [src/components/events/ExportParticipantsModal.css](../src/components/events/ExportParticipantsModal.css) | 57 |
| [src/components/events/ExportParticipantsModal.tsx](../src/components/events/ExportParticipantsModal.tsx) | 120 |

## Pessoa 8 — Base da app: arranque, rotas, dados, sessão, login e perfis

Como a app arranca, como se navega entre perfis e onde os dados são lidos e gravados (o plugin que escreve no `public/data.json`). Inclui o login, o layout comum (menu lateral e barra de topo) e as páginas de perfil.

**Pontos a explicar na apresentação**

- Como o `main.tsx` monta a app e o `routes.tsx` escolhe a página de cada perfil
- O ciclo dos dados: `loadDb` → alteração → `saveDb` → `PUT /api/db` → `public/data.json`
- Como a sessão guarda o utilizador e protege as rotas
- Repor os dados de demonstração

**Ordem de leitura sugerida:** Começa por `main.tsx`, `App.tsx`, `routes.tsx` e `routeTable.ts`; depois `store.ts` e `server/jsonDb.ts`; por fim a sessão, o login e o layout.

| Ficheiro | Linhas |
| --- | ---: |
| [index.html](../index.html) | 19 |
| [src/main.tsx](../src/main.tsx) | 19 |
| [src/App.tsx](../src/App.tsx) | 17 |
| [src/routes.tsx](../src/routes.tsx) | 206 |
| [src/routeTable.ts](../src/routeTable.ts) | 145 |
| [vite.config.ts](../vite.config.ts) | 12 |
| [server/jsonDb.ts](../server/jsonDb.ts) | 164 |
| [src/data/store.ts](../src/data/store.ts) | 211 |
| [src/data/useDb.ts](../src/data/useDb.ts) | 35 |
| [src/types.ts](../src/types.ts) | 443 |
| [src/data/utils.ts](../src/data/utils.ts) | 129 |
| [src/context/SavedSummaryProvider.tsx](../src/context/SavedSummaryProvider.tsx) | 55 |
| [src/context/SessionProvider.tsx](../src/context/SessionProvider.tsx) | 117 |
| [src/context/ToastProvider.tsx](../src/context/ToastProvider.tsx) | 102 |
| [src/context/savedSummaryContext.ts](../src/context/savedSummaryContext.ts) | 31 |
| [src/context/sessionContext.ts](../src/context/sessionContext.ts) | 22 |
| [src/context/toastContext.ts](../src/context/toastContext.ts) | 27 |
| [src/context/useSavedSummary.ts](../src/context/useSavedSummary.ts) | 10 |
| [src/context/useSession.ts](../src/context/useSession.ts) | 10 |
| [src/context/useToast.ts](../src/context/useToast.ts) | 10 |
| [src/hooks/useDocumentTitle.ts](../src/hooks/useDocumentTitle.ts) | 14 |
| [src/pages/auth/Auth.css](../src/pages/auth/Auth.css) | 341 |
| [src/pages/auth/AuthLayout.tsx](../src/pages/auth/AuthLayout.tsx) | 79 |
| [src/pages/auth/LoginPage.tsx](../src/pages/auth/LoginPage.tsx) | 141 |
| [src/pages/auth/RecoverPasswordPage.tsx](../src/pages/auth/RecoverPasswordPage.tsx) | 87 |
| [src/pages/auth/ResetDemoData.tsx](../src/pages/auth/ResetDemoData.tsx) | 55 |
| [src/pages/EmptyPage.css](../src/pages/EmptyPage.css) | 8 |
| [src/pages/EmptyPage.tsx](../src/pages/EmptyPage.tsx) | 25 |
| [src/pages/NotFoundPage.css](../src/pages/NotFoundPage.css) | 62 |
| [src/pages/NotFoundPage.tsx](../src/pages/NotFoundPage.tsx) | 58 |
| [src/components/layout/AppShell.css](../src/components/layout/AppShell.css) | 44 |
| [src/components/layout/AppShell.tsx](../src/components/layout/AppShell.tsx) | 55 |
| [src/components/layout/RoleLayout.tsx](../src/components/layout/RoleLayout.tsx) | 56 |
| [src/components/layout/Sidebar.css](../src/components/layout/Sidebar.css) | 113 |
| [src/components/layout/Sidebar.tsx](../src/components/layout/Sidebar.tsx) | 58 |
| [src/components/layout/Topbar.css](../src/components/layout/Topbar.css) | 207 |
| [src/components/layout/Topbar.tsx](../src/components/layout/Topbar.tsx) | 130 |
| [src/components/layout/nav.ts](../src/components/layout/nav.ts) | 69 |
| [src/data/perfil.ts](../src/data/perfil.ts) | 24 |
| [src/pages/estudante/ProfilePage.css](../src/pages/estudante/ProfilePage.css) | 143 |
| [src/pages/estudante/ProfilePage.tsx](../src/pages/estudante/ProfilePage.tsx) | 320 |
| [src/components/perfil/StaffProfileForm.css](../src/components/perfil/StaffProfileForm.css) | 153 |
| [src/components/perfil/StaffProfileForm.tsx](../src/components/perfil/StaffProfileForm.tsx) | 435 |
| [src/data/perfilStaff.ts](../src/data/perfilStaff.ts) | 215 |
| [src/pages/organizador/ProfilePage.tsx](../src/pages/organizador/ProfilePage.tsx) | 22 |
| [src/pages/admin/ProfilePage.tsx](../src/pages/admin/ProfilePage.tsx) | 22 |

## Pessoa 9 — Mapa do campus e planta da ESTiG

O mapa interativo do campus de Santa Apolónia, a planta dos três pisos da ESTiG com pesquisa de salas, e a gestão de locais pelo admin (criar e editar, escolher a posição no mapa).

**Pontos a explicar na apresentação**

- Como o mapa é desenhado em SVG (`CampusGrounds`, `MapFootprint`, `cenario.ts`)
- Clicar num edifício e abrir a planta; o estado fica no URL (`usePlantaNoUrl`)
- Pesquisa de salas e pisos (`plantas.ts`, `FloorPlanView`)
- Adicionar um local no admin com o `LocationPicker`

**Ordem de leitura sugerida:** Começa por `CampusMapPage` (estudante) e `CampusMapView`, depois `BuildingPlan`, `FloorPlanView` e `plantas.ts`, e por fim o lado do admin. Em `src/data/admin.ts`, lê só `localComCodigo`, `adicionarLocal` e `editarLocal`.

| Ficheiro | Linhas |
| --- | ---: |
| [src/components/map/BuildingPlan.tsx](../src/components/map/BuildingPlan.tsx) | 159 |
| [src/components/map/CampusGrounds.tsx](../src/components/map/CampusGrounds.tsx) | 104 |
| [src/components/map/CampusMapView.css](../src/components/map/CampusMapView.css) | 392 |
| [src/components/map/CampusMapView.tsx](../src/components/map/CampusMapView.tsx) | 127 |
| [src/components/map/FloorPlanView.css](../src/components/map/FloorPlanView.css) | 284 |
| [src/components/map/FloorPlanView.tsx](../src/components/map/FloorPlanView.tsx) | 190 |
| [src/components/map/LocationPicker.css](../src/components/map/LocationPicker.css) | 57 |
| [src/components/map/LocationPicker.tsx](../src/components/map/LocationPicker.tsx) | 127 |
| [src/components/map/MapFootprint.tsx](../src/components/map/MapFootprint.tsx) | 99 |
| [src/components/map/cenario.ts](../src/components/map/cenario.ts) (gerado: dados do desenho, não é preciso ler) | 72 |
| [src/components/map/plantasEstig.ts](../src/components/map/plantasEstig.ts) (gerado: dados do desenho, não é preciso ler) | 405 |
| [src/data/mapa.ts](../src/data/mapa.ts) | 38 |
| [src/data/plantas.ts](../src/data/plantas.ts) | 75 |
| [src/hooks/usePlantaNoUrl.ts](../src/hooks/usePlantaNoUrl.ts) | 62 |
| [src/pages/estudante/CampusMapPage.css](../src/pages/estudante/CampusMapPage.css) | 137 |
| [src/pages/estudante/CampusMapPage.tsx](../src/pages/estudante/CampusMapPage.tsx) | 209 |
| [src/pages/admin/CampusMapPage.css](../src/pages/admin/CampusMapPage.css) | 103 |
| [src/pages/admin/CampusMapPage.tsx](../src/pages/admin/CampusMapPage.tsx) | 189 |
| [src/pages/admin/CreateLocationPage.css](../src/pages/admin/CreateLocationPage.css) | 199 |
| [src/pages/admin/CreateLocationPage.tsx](../src/pages/admin/CreateLocationPage.tsx) | 86 |
| [src/pages/admin/EditLocationPage.tsx](../src/pages/admin/EditLocationPage.tsx) | 71 |
| [src/components/admin/LocationForm.tsx](../src/components/admin/LocationForm.tsx) | 513 |
| [src/data/locaisAdmin.ts](../src/data/locaisAdmin.ts) | 339 |
| [src/data/fotoLocal.ts](../src/data/fotoLocal.ts) | 29 |
