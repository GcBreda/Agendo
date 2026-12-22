// backend/test/agendamento-concorrencia.test.js
// Marcação dupla, no banco de verdade (só roda em banco "_test"): pedidos ao mesmo tempo para o mesmo horário.
// Antes das travas, 6 pedidos simultâneos viraram 3 consultas no mesmo horário (varredura de 08/12).
// Duas travas: a transação de criar() trava a linha do profissional, e o índice
// agendamentos_horario_em_aberto_key recusa duas consultas em aberto no mesmo horário.
//
// Precisa da migration 20261209003000_trava_marcacao_dupla aplicada no banco de teste
// (npx prisma migrate deploy, como no CI). Os dados são fictícios (e-mails @concorrencia.test) e são
// apagados no fim. Os lembretes são trocados por uma função vazia: o teste não usa o Redis.

const { exigirBancoDeTeste, subirApp, encerrarConexoes } = require('./helpers/ambiente')
exigirBancoDeTeste() // antes de qualquer consulta: o arquivo só roda em banco "_test"

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { test, describe, before, after, mock } = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const notificacoes = require('../src/jobs/notificacao.job')
const { prisma } = require('../src/prisma/client')
const { proximo } = require('./helpers/datas')
const { instanteBrasilia } = require('../src/utils/fuso')

const DOMINIO = '@concorrencia.test'
const segunda = proximo(1)
const ids = { usuarios: [], profissionalId: null, pacientes: [] }

async function criarUsuario(perfil, extra) {
  const sufixo = randomUUID()
  const usuario = await prisma.usuario.create({
    data: {
      nome: `Pessoa Fictícia ${perfil}`, email: `${perfil.toLowerCase()}-${sufixo}${DOMINIO}`,
      senhaHash: 'nao-e-um-hash', cpf: `TESTE-${sufixo}`, perfil, ...extra
    },
    include: { paciente: true, profissional: true }
  })
  ids.usuarios.push(usuario.id)
  return usuario
}

describe('marcação dupla no banco de verdade', () => {
  let servidor, tokens = []

  before(async () => {
    mock.method(notificacoes, 'agendarNotificacoes', async () => {})
    const pro = await criarUsuario('PROFISSIONAL', {
      profissional: { create: {
        crp: `TESTE-${randomUUID()}`, especialidade: 'TCC', valorSessao: 160, duracaoPadrao: 50, intervaloMin: 10,
        disponibilidades: { create: [{ diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '12:00' }] }
      } }
    })
    ids.profissionalId = pro.profissional.id
    for (let i = 0; i < 3; i++) {
      const pac = await criarUsuario('PACIENTE', { paciente: { create: {} } })
      ids.pacientes.push(pac.paciente.id)
      tokens.push(jwt.sign({ id: pac.id }, process.env.JWT_SECRET))
    }
    servidor = await subirApp(app)
  })

  after(async () => {
    try {
      // Na ordem das chaves estrangeiras: consultas, depois as pessoas (o resto vai junto, em cascata)
      await prisma.agendamento.deleteMany({ where: { profissionalId: ids.profissionalId } })
      await prisma.usuario.deleteMany({ where: { id: { in: ids.usuarios } } })
    } finally {
      mock.restoreAll()
      await servidor.fechar()
      await encerrarConexoes()
    }
  })

  const marcar = (token, hora) => fetch(`${servidor.url}/api/agendamentos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ profissionalId: ids.profissionalId, dataHora: `${segunda}T${hora}:00`, tipoSessao: 'ACOMPANHAMENTO' })
  })

  // 12 pedidos (3 pacientes, 4 cada): sem as travas, o código antigo marcava mais de uma consulta em todas
  // as rodadas feitas no ambiente de teste do Claude
  test('12 pedidos ao mesmo tempo para o mesmo horário: 1 consulta marcada e 11 recusas (409)', async () => {
    const respostas = await Promise.all([0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2].map(i => marcar(tokens[i], '09:00')))
    const situacoes = respostas.map(r => r.status).sort()
    assert.deepEqual(situacoes, [201, ...Array(11).fill(409)])
    const noBanco = await prisma.agendamento.count({
      where: { profissionalId: ids.profissionalId, dataHora: instanteBrasilia(`${segunda}T09:00`) }
    })
    assert.equal(noBanco, 1)
  })

  test('pedidos ao mesmo tempo para horários diferentes: todos marcados', async () => {
    const respostas = await Promise.all(['08:00', '10:00', '11:00'].map((hora, i) => marcar(tokens[i], hora)))
    assert.deepEqual(respostas.map(r => r.status), [201, 201, 201])
  })

  // O índice sozinho, sem passar pelo servidor: grava direto e desfaz tudo no fim (ROLLBACK)
  class Desfazer extends Error {}
  const consulta = (status, pacienteIndice = 0) => ({
    pacienteId: ids.pacientes[pacienteIndice], profissionalId: ids.profissionalId,
    dataHora: instanteBrasilia(`${segunda}T11:30`), valor: 160, tipoSessao: 'ACOMPANHAMENTO', status
  })

  test('o próprio banco recusa a segunda consulta em aberto no mesmo horário', async () => {
    await assert.rejects(
      prisma.$transaction(async tx => {
        await tx.agendamento.create({ data: consulta('PENDENTE', 0) })
        await tx.agendamento.create({ data: consulta('CONFIRMADO', 1) })
        throw new Error('NAO_RECUSOU: o banco deveria ter recusado')
      }, { timeout: 15000 }),
      err => err.code === 'P2002'
    )
  })

  test('cancelada, realizada e falta não ocupam o horário no índice', async () => {
    await assert.rejects(
      prisma.$transaction(async tx => {
        for (const status of ['CANCELADO', 'CANCELADO', 'REALIZADO', 'FALTOU']) {
          await tx.agendamento.create({ data: consulta(status, 0) })
        }
        await tx.agendamento.create({ data: consulta('PENDENTE', 1) })
        throw new Desfazer()
      }, { timeout: 15000 }),
      Desfazer
    )
  })
})
