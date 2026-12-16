/**
 * Textos da interface em português (idioma de origem).
 * As chaves seguem o formato `area.texto`. Os valores podem ter marcadores `{nome}`, trocados por `t('chave', { nome })`.
 * Este ficheiro define as chaves: o dicionário inglês tem de ter exatamente as mesmas (o TypeScript avisa se faltar alguma).
 */
export const pt = {
  // Nomes dos perfis.
  'perfil.estudante': 'Estudante',
  'perfil.organizador': 'Organizador',
  'perfil.admin': 'Administrador',
  'perfil.etiqueta.estudante': 'Perfil: Estudante',
  'perfil.etiqueta.organizador': 'Perfil: Organizador',
  'perfil.etiqueta.admin': 'Perfil: Administrador',

  // Entradas do menu lateral.
  'menu.paginaInicial': 'Página inicial',
  'menu.agenda': 'Agenda Académica',
  'menu.participacoes': 'As Minhas Participações',
  'menu.grupos': 'Grupos e Comunidades',
  'menu.oportunidades': 'Oportunidades',
  'menu.mapa': 'Mapa do Campus',
  'menu.notificacoes': 'Notificações',
  'menu.perfil': 'Perfil',
  'menu.meusEventos': 'Os Meus Eventos',
  'menu.utilizadores': 'Utilizadores',
  'menu.eventos': 'Eventos',

  // Estrutura comum das páginas autenticadas.
  'layout.logoInicio': 'UPB Connect · Página inicial',
  'layout.navegacao': 'Navegação principal',
  'layout.terminarSessao': 'Terminar sessão',
  'layout.saltarConteudo': 'Saltar para o conteúdo',
  'layout.aCarregarSessao': 'A carregar sessão…',
  'layout.sessaoTerminada': 'Sessão terminada',
  'layout.pesquisar': 'Pesquisar: “{query}”',
  'layout.pesquisaVazia': 'Escreve algo para pesquisar',
  'layout.erroIdioma': 'Não foi possível mudar o idioma.',

  // Barra superior.
  'topo.pesquisaPlaceholder': 'Pesquisar eventos, grupos, locais…',
  'topo.pesquisaGlobal': 'Pesquisa global',
  'topo.idioma': 'Idioma',
  'topo.notificacoes': 'Notificações',
  'topo.notificacoesPorLer': 'Notificações, {count} por ler',
  'topo.meuPerfil': 'O meu perfil: {name}, {role}',

  // Ecrãs de autenticação (login e recuperação).
  'auth.slogan': 'A tua vida académica num só lugar.',
  'auth.destaqueEventos': 'Eventos, workshops e feiras de emprego',
  'auth.destaqueGrupos': 'Grupos de estudo e associações',
  'auth.destaqueMapa': 'Mapa interativo do campus',
  'auth.idioma': 'Idioma:',
  'auth.emailInstitucional': 'Email institucional',
  'auth.emailPlaceholder': 'nome.apelido@upb.pt',
  'auth.erroEmailVazio': 'Erro: indica o teu email institucional',
  'auth.erroEmailInvalido': 'Erro: indica um email válido, por exemplo nome.apelido@upb.pt',
  'auth.erroPasswordVazia': 'Erro: indica a tua palavra-passe',
  'auth.erroSemConta': 'Erro: não existe nenhuma conta com este email',
  'auth.erroContaInativa': 'Erro: esta conta não está ativa. Contacta os Serviços Académicos',
  'auth.erroPerfil': 'Erro: esta conta não tem o perfil {role}',
  'auth.erroGenerico': 'Erro: não foi possível entrar',
  'login.titulo': 'Entrar',
  'login.texto': 'Acede com a tua conta institucional da UPB.',
  'login.password': 'Palavra-passe',
  'login.manterSessao': 'Manter sessão iniciada',
  'login.esqueci': 'Esqueci-me da palavra-passe',
  'login.entrar': 'Entrar',
  'login.aEntrar': 'A entrar…',
  'login.sso': 'Entrar com SSO institucional',
  'login.ssoIndisponivel': 'O SSO institucional ainda não está disponível nesta demonstração.',
  'login.boasVindas': 'Bem-vindo(a), {name}!',
  'recuperar.titulo': 'Recuperar palavra-passe',
  'recuperar.texto': 'Indica o teu email institucional e enviamos-te um link para criares uma nova palavra-passe.',
  'recuperar.enviadoPara':
    'Se {email} estiver registado, vais receber o link nos próximos minutos. Verifica também a pasta de spam.',
  'recuperar.aviso':
    'Se o email estiver registado, vais receber o link nos próximos minutos. Verifica também a pasta de spam.',
  'recuperar.enviar': 'Enviar link de recuperação',
  'recuperar.voltar': 'Voltar ao login',
  'recuperar.pedidoEnviado': 'Pedido de recuperação enviado',
  'repor.botao': 'Repor dados de demonstração',
  'repor.titulo': 'Repor dados de demonstração?',
  'repor.descricao':
    'Inscrições, eventos, grupos, oportunidades, notificações e perfis voltam ao estado inicial. As alterações feitas perdem-se.',
  'repor.cancelar': 'Cancelar',
  'repor.confirmar': 'Repor dados',
  'repor.aRepor': 'A repor…',
  'repor.sucesso': 'Dados de demonstração repostos',
  'repor.erro': 'Não foi possível repor os dados.',

  // Datas relativas (usadas em `utils/format.ts`).
  'data.agora': 'agora',
  'data.haMinutos': 'há {count} min',
  'data.haHoras': 'há {count} h',
  'data.ontem': 'ontem',
  'data.haDias': 'há {count} dias',
}

/** Chave de um texto da interface. */
export type MessageKey = keyof typeof pt

/** Dicionário completo de um idioma: um texto para cada chave. */
export type Messages = Record<MessageKey, string>
