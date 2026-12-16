# UPB Connect

Plataforma académica da UPB para estudantes, organizadores e administração: agenda de eventos, inscrições, participações e certificados, grupos, oportunidades, mapa do campus e notificações.

Feita com React 19, TypeScript e Vite. Ainda não tem back-end nem base de dados. Os dados de demonstração vêm de `public/data.json` e, em modo de desenvolvimento, as alterações ficam gravadas diretamente nesse ficheiro (ver [Onde ficam os dados](#onde-ficam-os-dados)).

## Requisitos

- [Node.js](https://nodejs.org/) **20.19 ou superior** (ou 22.12+). Inclui o `npm`.
- [Git](https://git-scm.com/) (opcional, só para clonar o repositório).
- Um browser atualizado (Chrome, Edge, Firefox ou Safari).

Para confirmar as versões instaladas (se o comando não for reconhecido, segue o passo 0):

```bash
node -v
npm -v
```

## Passo a passo

### 0. Instalar o Node.js

Se `node -v` já mostrar a versão 20.19 ou superior, passa ao passo 1.

**Windows e macOS (instalador)**

1. Abre [nodejs.org/pt/download](https://nodejs.org/pt/download).
2. Descarrega o instalador da versão **LTS** (`.msi` no Windows, `.pkg` no macOS).
3. Abre o ficheiro e segue o assistente com as opções predefinidas.
4. Fecha e volta a abrir o terminal e confirma com `node -v`.

**macOS com Homebrew**

```bash
brew install node
```

**Linux (Ubuntu/Debian)**

```bash
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
```

```bash
sudo apt-get install -y nodejs
```

**Alternativa: nvm (qualquer sistema)**

Permite ter várias versões do Node. Instala o [nvm](https://github.com/nvm-sh/nvm#installing-and-updating) (ou o [nvm-windows](https://github.com/coreybutler/nvm-windows/releases) no Windows) e depois:

```bash
nvm install --lts
```

```bash
nvm use --lts
```

O `npm` é instalado juntamente com o Node, não é preciso instalá-lo à parte.

### 1. Baixar o projeto

Com Git:

```bash
git clone https://github.com/aliciamunhoz/pub-connect.git
cd pub-connect
```

Sem Git: no GitHub, abre **Code → Download ZIP**, extrai o ficheiro e abre um terminal dentro da pasta extraída.

### 2. Instalar as dependências

```bash
npm install
```

Só é preciso fazer isto na primeira vez (ou quando o `package.json` mudar).

### 3. Arrancar em modo de desenvolvimento

```bash
npm run dev
```

O terminal mostra o endereço local, normalmente `http://localhost:5173`. Abre-o no browser. As alterações ao código atualizam a página automaticamente.

Para usar outra porta:

```bash
npm run dev -- --port 5176
```

Para parar o servidor, carrega em `Ctrl + C` no terminal.

### 4. Entrar na aplicação

No ecrã **Entrar**, escreve o email da conta de demonstração e **qualquer palavra-passe**. O perfil é escolhido a partir do email; o email do estudante já vem preenchido.

| Perfil      | Email                 |
| ----------- | --------------------- |
| Estudante   | joao.martins@upb.pt   |
| Organizador | marta.lopes@upb.pt    |
| Admin       | ana.ribeiro@upb.pt    |

Para trocar de perfil, usa **Terminar sessão** no fundo do menu lateral.

## Onde ficam os dados

A única base de dados é o ficheiro `public/data.json`. Com `npm run dev`, o plugin `server/jsonDb.ts` expõe-o no endpoint `/api/db`, e a app lê e grava sempre nele.

- A app só funciona com `npm run dev`: sem o servidor de desenvolvimento não há onde ler nem gravar os dados (até haver back-end).
- Cada gravação substitui o ficheiro inteiro. Com vários separadores abertos, uma alteração num atualiza os outros.
- Como o `public/data.json` é alterado pelo CRUD, as alterações aparecem no `git diff` e entram no build (`npm run build` copia-o para `dist/`).
- Depois de criar ou editar um evento, grupo, utilizador, local, oportunidade, notificação ou perfil, a app mostra um resumo do que foi gravado e, nas edições, os campos que mudaram.

## Limitações atuais

- O login não valida a palavra-passe e o botão **Entrar com SSO institucional** ainda não funciona. A autenticação real fica para a fase do back-end.
- Sem back-end, a app só corre com `npm run dev` e os dados não são partilhados entre computadores: cada pessoa tem o seu `public/data.json`.

## Outros comandos

| Comando           | O que faz                                                   |
| ----------------- | ----------------------------------------------------------- |
| `npm run lint`    | Analisa o código com o Oxlint.                              |
| `npm run build`   | Verifica os tipos (TypeScript) e gera a versão final em `dist/`. |

## Estrutura

```
public/data.json      dados da app (utilizadores, eventos, grupos, …), gravados pelo CRUD em desenvolvimento
server/jsonDb.ts      plugin do Vite que lê e grava o public/data.json em desenvolvimento
src/components/       componentes reutilizáveis (ui, eventos, grupos, mapa, …)
src/context/          sessão, toasts e confirmações com resumo do que foi gravado
src/pages/            páginas por perfil: auth, estudante, organizador, admin
src/data/             leitura e escrita dos dados e regras de negócio
src/data/store.ts     ponto único de leitura e gravação do public/data.json
src/routes.tsx        mapa de rotas por perfil
src/routeTable.ts     lista de ecrãs e caminhos
```

## Problemas comuns

- **`npm install` falha ou o `npm run dev` dá erro de versão** — confirma que o Node é 20.19+ (`node -v`) e atualiza-o se for preciso.
- **A porta já está ocupada** — o Vite escolhe outra automaticamente; usa o endereço que aparece no terminal, ou indica uma porta com `--port`.
- **As alterações não aparecem noutro browser ou computador** — é o esperado: cada instalação tem o seu próprio `public/data.json`.
- **Alterei o `public/data.json` e não vejo a diferença** — recarrega a página: a app lê o ficheiro quando arranca.
