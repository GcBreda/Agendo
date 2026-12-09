// backend/test/agendamento-lembretes.test.js
// Marcar consulta não espera a fila de lembretes (BullMQ no Redis; no Windows, o Memurai).
// Antes, com o Redis parado, a consulta era gravada mas a resposta nunca chegava: o paciente ficava
// esperando e, ao tentar de novo, recebia "Horário já ocupado".
//
// Roda sem PostgreSQL e sem Redis: banco falso em memória e fila trocada pelo teste. Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { randomUUID } = require('node:crypto')
const { criarBancoFalso } = require('./helpers/banco-falso')
const { proximo } = require('./helpers/datas')

const segunda = proximo(1)
const profissionalId = randomUUID()
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Lembretes', email: 'paciente.lembretes@exemplo.test' },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Lembretes', email: 'dra.lembretes@exemplo.test' }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  profissionais: [{ id: profissionalId, usuarioId: 'u-pro', duracaoPadrao: 50, intervaloMin: 10, valorSessao: 160, ativo: true }],
  disponibilidades: [{ id: 'd1', profissionalId, diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '12:00', ativo: true }]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after, mock } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const notificacoes = require('../src/jobs/notificacao.job')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const tokenPaciente = jwt.sign({ id: 'u-pac' }, process.env.JWT_SECRET)

describe('marcar consulta com a fila de lembretes fora do ar', () => {
  let servidor
  const marcar = hora => fetch(`${servidor.url}/api/agendamentos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenPaciente}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ profissionalId, dataHora: `${segunda}T${hora}:00`, tipoSessao: 'ACOMPANHAMENTO' })
  })

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('fila parada (nunca responde): a consulta é marcada e a resposta chega na hora', { timeout: 5000 }, async t => {
    t.mock.method(notificacoes, 'agendarNotificacoes', () => new Promise(() => {}))
    const inicio = Date.now()
    const res = await marcar('08:00')
    assert.equal(res.status, 201)
    assert.ok(Date.now() - inicio < 2000, 'a resposta demorou')
    assert.equal(banco._dados.agendamentos.length, 1)
    assert.equal(notificacoes.agendarNotificacoes.mock.callCount(), 1) // os lembretes foram pedidos
  })

  test('fila com erro: a consulta continua marcada e o log não mostra dados da pessoa', { timeout: 5000 }, async t => {
    t.mock.method(notificacoes, 'agendarNotificacoes', async () => {
      throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:6379'), { code: 'ECONNREFUSED' })
    })
    const linhas = []
    const espiao = mock.method(console, 'error', (...args) => linhas.push(args.join(' ')))
    try {
      const res = await marcar('09:00')
      assert.equal(res.status, 201)
      await new Promise(r => setTimeout(r, 50)) // deixa o erro da fila chegar ao log
    } finally {
      espiao.mock.restore()
    }
    const log = linhas.join('\n')
    assert.match(log, /\[Lembretes\] não agendados para a consulta [0-9a-f-]{36}: Error ECONNREFUSED/)
    assert.equal(log.includes('paciente.lembretes@exemplo.test'), false)
    assert.equal(banco._dados.agendamentos.length, 2)
  })
})
