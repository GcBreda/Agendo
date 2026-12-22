// Regras da sessão no navegador, fora do Axios e do React para poderem ser testadas com node --test.
//
// Sessão = o token de acesso (15 minutos), o de renovação (7 dias) e quem está logado, no localStorage.
// O localStorage guarda também o tema, a letra e o guia "já visto": por isso nada aqui usa clear(),
// que apagava tudo isso junto (22/12).

export const CHAVES_DA_SESSAO = ['agendo_access_token', 'agendo_refresh_token', 'agendo_usuario']

export function limparSessao(armazenamento) {
  for (const chave of CHAVES_DA_SESSAO) armazenamento.removeItem(chave)
}

export function guardarSessao(armazenamento, { accessToken, refreshToken, usuario }) {
  armazenamento.setItem('agendo_access_token', accessToken)
  armazenamento.setItem('agendo_refresh_token', refreshToken)
  if (usuario) armazenamento.setItem('agendo_usuario', JSON.stringify(usuario))
}

// Só vale a pena renovar quando um pedido comum recebe 401 (o token de acesso venceu). O 401 das rotas
// /auth/... é outra coisa: no login, quer dizer "senha errada". Antes, o site tentava renovar também aí,
// e a pessoa lia "Refresh token não fornecido." no lugar de "Credenciais inválidas.".
export function deveRenovar(erro) {
  const pedido = erro?.config
  if (erro?.response?.status !== 401 || !pedido || pedido._retry) return false
  return !/^\/?auth\//.test(pedido.url || '')
}

// A renovação falhou: a sessão acabou de verdade, ou só não deu para falar com o servidor?
// Sem resposta (rede) ou com erro do servidor (5xx, 429), a sessão continua, para tentar de novo depois.
export function sessaoAcabou(erroDaRenovacao) {
  return [401, 404, 422].includes(erroDaRenovacao?.response?.status)
}

export const SEM_CONEXAO = 'Não foi possível falar com o servidor. Confira a conexão e tente de novo.'

// A mensagem que a pessoa vê quando um pedido falha.
// 422 traz { errors: [{ msg }] }; os outros erros, { error }. Sem resposta, foi a conexão.
export function mensagemDoErro(erro, padrao) {
  if (!erro?.response) return SEM_CONEXAO
  const { data } = erro.response
  return data?.errors?.find(e => e?.msg && e.msg !== 'Invalid value')?.msg || data?.error || padrao
}

// ── Aviso de sessão encerrada ────────────────────────────────
// O api.js descobre que a sessão acabou, e quem mostra a tela é o AuthContext. Um avisa o outro por aqui.
const ouvintes = new Set()
export function aoEncerrarSessao(funcao) {
  ouvintes.add(funcao)
  return () => ouvintes.delete(funcao)
}
export function avisarSessaoEncerrada() {
  for (const funcao of ouvintes) funcao()
}
