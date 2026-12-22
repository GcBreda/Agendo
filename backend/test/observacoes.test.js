// backend/test/observacoes.test.js
// Observações práticas da consulta (Dia 30): só o profissional da consulta lê e escreve, e o texto
// fica cifrado. O paciente e os outros profissionais recebem 403; sem a chave, a rota responde 503 e
// não grava nada; um bloco copiado de outra consulta não abre.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.
// O teste observacoes-banco.test.js confere a tabela e o texto cifrado no PostgreSQL.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'
const { randomBytes, randomUUID } = require('node:crypto')
process.env.PRONTUARIO_KEY ||= randomBytes(32).toString('base64') // chave fictícia, só deste teste

const { criarBancoFalso } = require('./helpers/banco-falso')

const CONSULTA_A = randomUUID()
const CONSULTA_B = randomUUID()
const CONSULTA_DO_OUTRO = randomUUID()
const quando = new Date('2026-12-21T13:00:00Z')
const consulta = (id, profissionalId) => ({
  id, pacienteId: 'pac-1', profissionalId, dataHora: quando, duracaoMin: 50, valor: 180, tipoSessao: 'TCC', status: 'PENDENTE', pagamentoId: null
})
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Profissional da Consulta', email: 'pro@observacoes.test' },
    { id: 'u-pro2', perfil: 'PROFISSIONAL', nome: 'Outro Profissional', email: 'outro@observacoes.test' },
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente da Consulta', email: 'pac@observacoes.test' }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  profissionais: [{ id: 'pro-1', usuarioId: 'u-pro', ativo: true }, { id: 'pro-2', usuarioId: 'u-pro2', ativo: true }],
  agendamentos: [consulta(CONSULTA_A, 'pro-1'), consulta(CONSULTA_B, 'pro-1'), { ...consulta(CONSULTA_DO_OUTRO, 'pro-2'), dataHora: new Date('2026-12-21T15:00:00Z') }]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const token = id => jwt.sign({ id }, process.env.JWT_SECRET)
const TEXTO = 'Trazer o encaminhamento; sala 2 (texto fictício).'

describe('observações práticas da consulta, cifradas (Dia 30)', () => {
  let servidor
  const pedir = (id, quem, metodo = 'GET', corpo) => fetch(`${servidor.url}/api/agendamentos/${id}/observacoes`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(quem ? { Authorization: `Bearer ${token(quem)}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo)
  })
  const salvar = (id, corpo, quem = 'u-pro') => pedir(id, quem, 'PUT', corpo)
  const noBanco = id => banco._dados.observacoesConsulta.find(o => o.agendamentoId === id)
  // Retrato do registro para comparar depois (structuredClone troca Buffer por Uint8Array)
  const retrato = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) =>
    [k, Buffer.isBuffer(v) ? v.toString('hex') : v instanceof Date ? v.toISOString() : v]))

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('sem login: 401', async () => {
    assert.equal((await pedir(CONSULTA_A, null)).status, 401)
    assert.equal((await salvar(CONSULTA_A, { texto: 'x' }, null)).status, 401)
  })

  test('o profissional da consulta grava e lê; o banco guarda só o bloco cifrado', async () => {
    let res = await salvar(CONSULTA_A, { texto: `   ${TEXTO}  ` })
    assert.equal(res.status, 200)
    assert.equal((await res.json()).observacao.texto, TEXTO)

    const registro = noBanco(CONSULTA_A)
    assert.ok(Buffer.isBuffer(registro.conteudoCifrado))
    assert.equal(registro.conteudoCifrado.includes(Buffer.from('encaminhamento')), false, 'texto aberto no banco')
    assert.equal(registro.iv.length, 12)
    assert.equal(registro.authTag.length, 16)
    assert.equal(registro.chaveId, 1)
    assert.equal('texto' in registro, false)

    res = await pedir(CONSULTA_A, 'u-pro')
    assert.equal(res.status, 200)
    const { observacao } = await res.json()
    assert.equal(observacao.texto, TEXTO)
    assert.ok(observacao.atualizadoEm)
  })

  test('gravar de novo troca o texto, com IV novo', async () => {
    const ivAntes = Buffer.from(noBanco(CONSULTA_A).iv)
    assert.equal((await salvar(CONSULTA_A, { texto: 'Pediu recibo (texto fictício).' })).status, 200)
    assert.equal(banco._dados.observacoesConsulta.filter(o => o.agendamentoId === CONSULTA_A).length, 1)
    assert.equal(ivAntes.equals(noBanco(CONSULTA_A).iv), false)
    assert.equal((await (await pedir(CONSULTA_A, 'u-pro')).json()).observacao.texto, 'Pediu recibo (texto fictício).')
  })

  test('o paciente da consulta não lê nem escreve: 403', async () => {
    const res = await pedir(CONSULTA_A, 'u-pac')
    assert.equal(res.status, 403)
    assert.equal((await res.text()).includes('recibo'), false)
    assert.equal((await salvar(CONSULTA_A, { texto: 'do paciente' }, 'u-pac')).status, 403)
    assert.equal((await salvar(CONSULTA_B, { texto: 'do paciente' }, 'u-pac')).status, 403)
    assert.equal(noBanco(CONSULTA_B), undefined)
  })

  test('outro profissional não lê nem altera: 403, e nada muda', async () => {
    const antes = retrato(noBanco(CONSULTA_A))
    const res = await pedir(CONSULTA_A, 'u-pro2')
    assert.equal(res.status, 403)
    assert.equal((await res.text()).includes('recibo'), false)
    assert.equal((await salvar(CONSULTA_A, { texto: 'de outro profissional' }, 'u-pro2')).status, 403)
    assert.equal((await salvar(CONSULTA_A, { texto: '' }, 'u-pro2')).status, 403) // nem apagar
    assert.deepEqual(retrato(noBanco(CONSULTA_A)), antes)
    // E o dono da consulta também não mexe na do outro profissional
    assert.equal((await pedir(CONSULTA_DO_OUTRO, 'u-pro')).status, 403)
    assert.equal((await salvar(CONSULTA_DO_OUTRO, { texto: 'x' })).status, 403)
  })

  test('id que não é de consulta: 422; consulta que não existe: 404', async () => {
    assert.equal((await pedir('nao-e-um-id', 'u-pro')).status, 422)
    assert.equal((await salvar(randomUUID(), { texto: 'x' })).status, 404)
    assert.equal((await pedir(randomUUID(), 'u-pro')).status, 404)
  })

  test('texto em branco apaga as observações', async () => {
    assert.equal((await salvar(CONSULTA_B, { texto: 'Temporária (texto fictício).' })).status, 200)
    assert.ok(noBanco(CONSULTA_B))
    let res = await salvar(CONSULTA_B, { texto: '   ' })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { observacao: null })
    assert.equal(noBanco(CONSULTA_B), undefined)
    res = await pedir(CONSULTA_B, 'u-pro')
    assert.deepEqual(await res.json(), { observacao: null })
    assert.ok(noBanco(CONSULTA_A), 'apagar uma não apaga as outras')
  })

  test('valores inválidos: 422, e nada muda', async () => {
    const antes = retrato(noBanco(CONSULTA_A))
    const casos = [
      [{}, 'Envie o texto das observações (em branco para apagar).'],
      [{ texto: 'x'.repeat(301) }, 'Observações: até 300 caracteres.'],
      [{ texto: 123 }, 'Observações inválidas.'],
      [{ texto: { set: 'x' } }, 'Observações inválidas.'],
      [{ texto: ['lista'] }, 'Observações inválidas.']
    ]
    for (const [corpo, mensagem] of casos) {
      const res = await salvar(CONSULTA_A, corpo)
      assert.equal(res.status, 422, JSON.stringify(corpo))
      assert.ok((await res.json()).errors.some(e => e.msg === mensagem), mensagem)
    }
    assert.deepEqual(retrato(noBanco(CONSULTA_A)), antes)
  })

  test('bloco copiado de outra consulta não abre (o AAD liga o bloco à consulta)', async () => {
    const original = noBanco(CONSULTA_A)
    const copia = { ...original, conteudoCifrado: Buffer.from(original.conteudoCifrado), id: randomUUID(), agendamentoId: CONSULTA_B }
    banco._dados.observacoesConsulta.push(copia)
    const res = await pedir(CONSULTA_B, 'u-pro')
    assert.equal(res.status, 500)
    const texto = await res.text()
    assert.deepEqual(JSON.parse(texto), { error: 'Não foi possível abrir as observações.' })
    assert.equal(texto.includes('recibo'), false)
    banco._dados.observacoesConsulta = banco._dados.observacoesConsulta.filter(o => o.id !== copia.id)
  })

  test('sem a chave, 503: não lê e não grava nada, nem em texto aberto', async () => {
    const chave = process.env.PRONTUARIO_KEY
    delete process.env.PRONTUARIO_KEY
    try {
      assert.equal((await pedir(CONSULTA_A, 'u-pro')).status, 503)
      const res = await salvar(CONSULTA_B, { texto: 'sem chave' })
      assert.equal(res.status, 503)
      assert.deepEqual(await res.json(), { error: 'Observações temporariamente indisponíveis.' })
      assert.equal(noBanco(CONSULTA_B), undefined)
    } finally {
      process.env.PRONTUARIO_KEY = chave
    }
  })

  test('a lista de consultas não traz as observações, nem para o profissional', async () => {
    for (const quem of ['u-pro', 'u-pac']) {
      const { agendamentos } = await (await fetch(`${servidor.url}/api/agendamentos`, { headers: { Authorization: `Bearer ${token(quem)}` } })).json()
      assert.ok(agendamentos.length > 0)
      assert.equal(JSON.stringify(agendamentos).includes('observac'), false, quem)
    }
  })
})
