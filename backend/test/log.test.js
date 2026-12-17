// backend/test/log.test.js
// O log do servidor não leva dados pessoais (CLAUDE.md: "Logs da aplicação nunca contêm ... senha, token
// ou documento de paciente").
// Antes: um erro do Prisma escrevia no log o e-mail, o CPF e o hash da senha do pedido; o JSON quebrado
// do login repetia a senha enviada; recuperar senha escrevia o e-mail e um código.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { criarBancoFalso } = require('./helpers/banco-falso')
const banco = criarBancoFalso({
  usuarios: [{ id: 'u-log', perfil: 'PACIENTE', nome: 'Paciente do Log', email: 'paciente.log@exemplo.test' }]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after, mock } = require('node:test')
const assert = require('node:assert/strict')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')
const { resumoDoErro, ondeAconteceu, registrar, SO_TEXTO } = require('../src/utils/log')
const { errorHandler } = require('../src/middleware/error.middleware')
const { NIVEIS_DE_LOG } = require('../src/prisma/client')

// Dados fictícios que NÃO podem aparecer no log
const EMAIL = 'fulana.ficticia@exemplo.test'
const CPF = '123.456.789-09'
const HASH = '$2a$12$hashficticiohashficticiohashficticiohashficticio12'

// Um erro como o que o Prisma lança: a mensagem repete os dados do pedido
function erroDoPrisma() {
  const err = new Error(`Invalid \`prisma.usuario.create()\` invocation:\n{ data: { email: "${EMAIL}", cpf: "${CPF}", senhaHash: "${HASH}", telefone: { a: 1 } } }\nArgument \`telefone\`: Invalid value provided.`)
  err.name = 'PrismaClientValidationError'
  return err
}

// Junta tudo o que foi escrito no console durante "fazer"
async function oQueFoiParaOLog(fazer) {
  const linhas = []
  const guardar = (...args) => linhas.push(args.map(String).join(' '))
  const espioes = ['log', 'error', 'warn', 'info'].map(nivel => mock.method(console, nivel, guardar))
  try { await fazer() } finally { espioes.forEach(e => e.mock.restore()) }
  return linhas.join('\n')
}

// Ponto único de log (Dia 20): só texto passa. Um objeto nunca é escrito, nem por engano
describe('registrar: o ponto único de log', () => {
  test('texto vai para o log como está', async () => {
    const log = await oQueFoiParaOLog(async () => {
      registrar.info('[Lembrete simulado] 1_DIA_ANTES da consulta abc')
      registrar.erro('[Erro] GET /api/x → TypeError: algo')
    })
    assert.match(log, /\[Lembrete simulado\] 1_DIA_ANTES da consulta abc/)
    assert.match(log, /\[Erro\] GET \/api\/x → TypeError: algo/)
  })

  test('objeto (um erro inteiro, um corpo de pedido) não é escrito: vai só o aviso', async () => {
    const log = await oQueFoiParaOLog(async () => {
      registrar.erro(erroDoPrisma())
      registrar.info({ email: EMAIL, cpf: CPF })
      registrar.erro(undefined)
    })
    for (const dado of [EMAIL, CPF, HASH, 'Invalid']) assert.equal(log.includes(dado), false, dado)
    assert.equal(log.split('\n').filter(l => l === SO_TEXTO).length, 3)
  })
})

describe('resumo do erro para o log', () => {
  test('erro do Prisma: só o tipo, sem e-mail, CPF nem hash', () => {
    const resumo = resumoDoErro(erroDoPrisma())
    assert.equal(resumo, 'PrismaClientValidationError')
    for (const dado of [EMAIL, CPF, HASH]) assert.equal(resumo.includes(dado), false)
  })

  test('erro conhecido do Prisma: tipo e código', () => {
    const err = Object.assign(new Error(`Unique constraint failed on the fields: (\`email\`) ${EMAIL}`),
      { name: 'PrismaClientKnownRequestError', code: 'P2002' })
    assert.equal(resumoDoErro(err), 'PrismaClientKnownRequestError P2002')
  })

  test('JSON quebrado: só o tipo do erro, sem o pedaço do corpo enviado', () => {
    const err = Object.assign(new SyntaxError(`Unexpected token 'x', "{"senha": xsenha-ficticia}" is not valid JSON`),
      { type: 'entity.parse.failed', status: 400 })
    const resumo = resumoDoErro(err)
    assert.equal(resumo, 'SyntaxError entity.parse.failed')
    assert.equal(resumo.includes('senha-ficticia'), false)
  })

  test('erro do nosso código: mantém a mensagem, que ajuda a consertar', () => {
    const err = new TypeError("Cannot read properties of undefined (reading 'toUpperCase')")
    assert.equal(resumoDoErro(err), "TypeError: Cannot read properties of undefined (reading 'toUpperCase')")
  })

  test('onde aconteceu: só as linhas "at", sem a mensagem', () => {
    const onde = ondeAconteceu(erroDoPrisma())
    assert.match(onde, /^\s+at /)
    for (const dado of [EMAIL, CPF, HASH]) assert.equal(onde.includes(dado), false)
  })

  test('o Prisma não escreve os próprios erros no log (sem o nível "error")', () => {
    assert.equal(NIVEIS_DE_LOG.includes('error'), false)
  })
})

describe('error.middleware', () => {
  const resposta = () => {
    const res = { statusCode: 200, corpo: null }
    res.status = codigo => { res.statusCode = codigo; return res }
    res.json = corpo => { res.corpo = corpo; return res }
    return res
  }

  test('erro do Prisma: 500 genérico para quem pediu e log sem dados pessoais', async () => {
    const res = resposta()
    const log = await oQueFoiParaOLog(() =>
      errorHandler(erroDoPrisma(), { method: 'POST', originalUrl: `/api/auth/cadastro?email=${EMAIL}` }, res, () => {}))
    assert.equal(res.statusCode, 500)
    assert.deepEqual(res.corpo, { error: 'Erro interno do servidor.' })
    assert.match(log, /\[Erro\] POST \/api\/auth\/cadastro → PrismaClientValidationError/)
    for (const dado of [EMAIL, CPF, HASH]) assert.equal(log.includes(dado), false, `o log mostrou ${dado}`)
  })
})

describe('pelas rotas', () => {
  let servidor
  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('login com JSON quebrado: 400 sem repetir o corpo e log sem a senha', async () => {
    let res
    const log = await oQueFoiParaOLog(async () => {
      res = await fetch(`${servidor.url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: `{"email": "${EMAIL}", "senha": senha-ficticia-123`
      })
    })
    assert.equal(res.status, 400)
    const corpo = await res.json()
    assert.deepEqual(corpo, { error: 'Dados em formato inválido.' })
    assert.equal(log.includes('senha-ficticia-123'), false)
    assert.equal(log.includes(EMAIL), false)
  })

  test('recuperar senha de quem existe: 200 e nada de e-mail ou código no log', async () => {
    let res
    const log = await oQueFoiParaOLog(async () => {
      res = await fetch(`${servidor.url}/api/auth/recuperar-senha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'paciente.log@exemplo.test' })
      })
    })
    assert.equal(res.status, 200)
    assert.equal(log.includes('paciente.log@exemplo.test'), false)
    assert.doesNotMatch(log, /\b\d{6}\b/) // nenhum código de 6 dígitos
  })
})
