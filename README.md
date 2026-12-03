# UPB Connect

Plataforma académica da UPB para estudantes, organizadores e administração: agenda de eventos, inscrições, participações e certificados, grupos, oportunidades, mapa do campus e notificações.

Feita com React 19, TypeScript e Vite. Não precisa de servidor nem de base de dados: os dados de demonstração vêm de `public/data.json` e as alterações ficam guardadas no `localStorage` do browser.

## Requisitos

- [Node.js](https://nodejs.org/) **20.19 ou superior** (ou 22.12+). Inclui o `npm`.
- [Git](https://git-scm.com/) (opcional, só para clonar o repositório).
- Um browser atualizado (Chrome, Edge, Firefox ou Safari).

Para confirmar as versões instaladas:

```bash
node -v
npm -v
```

## Passo a passo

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

No ecrã **Entrar**, escolhe o perfil de demonstração. O email é preenchido automaticamente e **qualquer palavra-passe** é aceite.

| Perfil      | Email                 |
| ----------- | --------------------- |
| Estudante   | joao.martins@upb.pt   |
| Organizador | marta.lopes@upb.pt    |
| Admin       | ana.ribeiro@upb.pt    |

Para trocar de perfil, usa **Terminar sessão** no fundo do menu lateral.

### 5. Repor os dados de demonstração

Inscrições, perfis e notificações alterados ficam guardados no browser. Para voltar ao estado inicial, abre as ferramentas de programador do browser (**F12**), vai a **Application → Local Storage → http://localhost:…** e apaga as chaves que começam por `upb-connect:`. Depois recarrega a página.

## Outros comandos

| Comando           | O que faz                                                   |
| ----------------- | ----------------------------------------------------------- |
| `npm run lint`    | Analisa o código com o Oxlint.                              |
| `npm run build`   | Verifica os tipos (TypeScript) e gera a versão final em `dist/`. |
| `npm run preview` | Serve localmente a versão gerada pelo `build`.              |

## Estrutura

```
public/data.json      dados de demonstração (utilizadores, eventos, grupos, …)
src/components/       componentes reutilizáveis (ui, eventos, grupos, mapa, …)
src/pages/            páginas por perfil: auth, estudante, organizador, admin
src/data/             leitura e escrita dos dados e regras de negócio
src/routes.tsx        mapa de rotas por perfil
src/routeTable.ts     lista de ecrãs e caminhos
```

## Problemas comuns

- **`npm install` falha ou o `npm run dev` dá erro de versão** — confirma que o Node é 20.19+ (`node -v`) e atualiza-o se for preciso.
- **A porta já está ocupada** — o Vite escolhe outra automaticamente; usa o endereço que aparece no terminal, ou indica uma porta com `--port`.
- **Os dados parecem estranhos depois de vários testes** — repõe os dados como no passo 5.
