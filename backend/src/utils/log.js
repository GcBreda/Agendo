// backend/src/utils/log.js
// O que pode ir para o log do servidor quando algo dá errado.
//
// "Logs da aplicação nunca contêm conteúdo de prontuário, senha, token ou documento de paciente" (CLAUDE.md).
// A mensagem de um erro do Prisma traz os dados do pedido: num cadastro com telefone no formato errado,
// ela mostrava o e-mail, o CPF e o hash da senha. A de JSON quebrado traz um pedaço do corpo enviado,
// que pode ser a senha do login. Desses dois, o log guarda só o tipo e o código do erro.

// Erro do Prisma (PrismaClientValidationError, PrismaClientKnownRequestError...) ou do leitor de JSON
// do Express (body-parser marca os erros dele com "type", como "entity.parse.failed")
const mensagemPodeTerDados = err =>
  String(err?.name || '').startsWith('PrismaClient') || typeof err?.type === 'string'

// Uma linha: tipo, código (P2002, entity.parse.failed...) e, só quando é seguro, a mensagem
function resumoDoErro(err) {
  const tipo = err?.name || 'Erro'
  const codigo = err?.code || err?.type
  const resumo = codigo ? `${tipo} ${codigo}` : tipo
  if (mensagemPodeTerDados(err) || !err?.message) return resumo
  return `${resumo}: ${err.message}`
}

// Onde o erro aconteceu: só as linhas "at arquivo:linha" da pilha, que não têm dados do pedido.
// A primeira linha da pilha repete a mensagem, por isso fica de fora.
function ondeAconteceu(err, linhas = 4) {
  return String(err?.stack || '').split('\n').filter(l => /^\s+at /.test(l)).slice(0, linhas).join('\n')
}

module.exports = { resumoDoErro, ondeAconteceu, mensagemPodeTerDados }
