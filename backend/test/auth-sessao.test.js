// backend/test/auth-sessao.test.js
// Renovar e encerrar a sessão: POST /api/auth/refresh e POST /api/auth/logout.
// O token de renovação precisa chegar como texto. Antes, um objeto como { "not": "" } virava filtro do
// Prisma e o logout, sem login nenhum, apagava as sessões de todos os usuários (ver CLAUDE.md).
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { criarBancoFalso } = require('./helpers/banco-falso')

const daqui7dias = new Date(Date.now() + 7 * 864e5)
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-1', perfil: 'PACIENTE', nome: 'Paciente Sessão Um', email: 'sessao1@exemplo.test' },
    { id: 'u-2', perfil: 'PROFISSIONAL', nome: 'Dra. Sessão Dois', email: 'sessao2@exemplo.test' }
  ],
  refreshTokens: [
    { id: 'rt-1', token: 'token-ficticio-um', usuarioId: 'u-1', expiresAt: daqui7dias },
    { id: 'rt-2', token: 'token-ficticio-dois', usuarioId: 'u-2', expiresAt: daqui7dias },
    { id: 'rt-3', token: 'token-ficticio-tres', usuarioId: 'u-2', expiresAt: daqui7dias }
  ]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const sessoes = () => banco._dados.refreshTokens.map(r => r.token).sort()

describe('sessão: refresh e logout só aceitam o token como texto', () => {
  let servidor
  const pedir = (rota, corpo) => fetch(`${servidor.url}/api/auth/${rota}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo)
  })

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('logout com objeto no lugar do token: 422 e nenhuma sessão apagada', async () => {
    const antes = sessoes()
    for (const malicioso of [{ not: '' }, { contains: '' }, { in: ['token-ficticio-um'] }, ['token-ficticio-um'], 123]) {
      const res = await pedir('logout', { refreshToken: malicioso })
      assert.equal(res.status, 422, `logout com ${JSON.stringify(malicioso)}`)
    }
    assert.deepEqual(sessoes(), antes)
  })

  test('logout sem token, com null ou vazio: 200 e nada apagado, como antes', async () => {
    const antes = sessoes()
    for (const corpo of [{}, { refreshToken: null }, { refreshToken: '' }]) {
      assert.equal((await pedir('logout', corpo)).status, 200)
    }
    assert.deepEqual(sessoes(), antes)
  })

  test('logout com o token certo apaga só aquela sessão', async () => {
    const res = await pedir('logout', { refreshToken: 'token-ficticio-tres' })
    assert.equal(res.status, 200)
    assert.deepEqual(sessoes(), ['token-ficticio-dois', 'token-ficticio-um'])
  })

  test('refresh com objeto, número ou lista: 422, e nenhuma sessão muda', async () => {
    const antes = sessoes()
    for (const malicioso of [{ not: '' }, 42, ['token-ficticio-um']]) {
      const res = await pedir('refresh', { refreshToken: malicioso })
      assert.equal(res.status, 422, `refresh com ${JSON.stringify(malicioso)}`)
    }
    assert.deepEqual(sessoes(), antes)
  })

  test('refresh sem token: 401, como antes', async () => {
    assert.equal((await pedir('refresh', {})).status, 401)
    assert.equal((await pedir('refresh', { refreshToken: null })).status, 401)
  })

  // Dia 17: o token de renovação passou a vir do crypto.randomUUID() do Node (o pacote uuid saiu).
  // Continua um UUID v4, e cada troca gera um diferente.
  test('o token de renovação novo é um UUID v4, diferente a cada troca', async () => {
    const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    const primeiro = await (await pedir('refresh', { refreshToken: 'token-ficticio-dois' })).json()
    const segundo = await (await pedir('refresh', { refreshToken: primeiro.refreshToken })).json()
    assert.match(primeiro.refreshToken, UUID_V4)
    assert.match(segundo.refreshToken, UUID_V4)
    assert.notEqual(primeiro.refreshToken, segundo.refreshToken)
    assert.equal(sessoes().includes(primeiro.refreshToken), false) // o usado deixou de valer
    assert.equal(sessoes().includes(segundo.refreshToken), true)
  })

  test('refresh com o token certo troca por um novo; o antigo deixa de valer', async () => {
    const res = await pedir('refresh', { refreshToken: 'token-ficticio-um' })
    assert.equal(res.status, 200)
    const { accessToken, refreshToken } = await res.json()
    assert.equal(typeof accessToken, 'string')
    assert.notEqual(refreshToken, 'token-ficticio-um')
    assert.equal(sessoes().includes('token-ficticio-um'), false)
    assert.equal(sessoes().includes(refreshToken), true)
    // usar o antigo de novo não funciona
    assert.equal((await pedir('refresh', { refreshToken: 'token-ficticio-um' })).status, 401)
  })
})
