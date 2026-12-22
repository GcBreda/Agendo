// backend/test/agendamento-situacao-banco.test.js
// Mudança de situação no banco de verdade (só roda em banco "_test"), Dia 20, item 7 da revisão do PR #3.
// A gravação usa prisma.agendamento.update com o id, a situação em aberto e o horário no "where"
// (extendedWhereUnique, estável no Prisma 5). Os testes em memória usam um banco falso; estes conferem
// que o Prisma de verdade aceita esse "where", responde P2025 quando nada casa e recusa um update sem id.
//
// Dados fictícios (e-mails @situacao-banco.test), apagados no fim. Lembretes trocados por uma função vazia.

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

const DOMINIO = '@situacao-banco.test'
const DIA = 864e5
const ids = { usuarios: [], profissionalId: null, pacienteId: null }
const em = dias => new Date(Date.now() + dias * DIA) // negativo = no passado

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

describe('mudança de situação no banco de verdade (Dia 20)', () => {
  let servidor, tokenPaciente, tokenProfissional

  const consulta = (dias, status) => prisma.agendamento.create({
    data: {
      pacienteId: ids.pacienteId, profissionalId: ids.profissionalId, dataHora: em(dias),
      duracaoMin: 50, valor: 160, tipoSessao: 'ACOMPANHAMENTO', status
    }
  })
  const pedir = (id, acao, token) => fetch(`${servidor.url}/api/agendamentos/${id}/${acao}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}` }
  })
  const situacao = async id => (await prisma.agendamento.findUnique({ where: { id } })).status

  before(async () => {
    mock.method(notificacoes, 'agendarNotificacoes', async () => {})
    const pro = await criarUsuario('PROFISSIONAL', {
      profissional: { create: { crp: `TESTE-${randomUUID()}`, especialidade: 'TCC', valorSessao: 160 } }
    })
    const pac = await criarUsuario('PACIENTE', { paciente: { create: {} } })
    ids.profissionalId = pro.profissional.id
    ids.pacienteId = pac.paciente.id
    tokenProfissional = jwt.sign({ id: pro.id }, process.env.JWT_SECRET)
    tokenPaciente = jwt.sign({ id: pac.id }, process.env.JWT_SECRET)
    servidor = await subirApp(app)
  })

  after(async () => {
    try {
      await prisma.agendamento.deleteMany({ where: { profissionalId: ids.profissionalId } })
      await prisma.vinculo.deleteMany({ where: { profissionalId: ids.profissionalId } }) // "compareceu" cria o vínculo (22/12)
      await prisma.usuario.deleteMany({ where: { id: { in: ids.usuarios } } })
    } finally {
      mock.restoreAll()
      await servidor.fechar()
      await encerrarConexoes()
    }
  })

  test('pela API: cancelar antes do horário e registrar presença e falta depois dele', async () => {
    const futura = await consulta(2, 'PENDENTE')
    const passada = await consulta(-1, 'CONFIRMADO')
    const outraPassada = await consulta(-2, 'PENDENTE')
    assert.equal((await pedir(futura.id, 'cancelar', tokenPaciente)).status, 200)
    assert.equal((await pedir(passada.id, 'realizar', tokenProfissional)).status, 200)
    assert.equal((await pedir(outraPassada.id, 'falta', tokenProfissional)).status, 200)
    assert.equal(await situacao(futura.id), 'CANCELADO')
    assert.equal(await situacao(passada.id), 'REALIZADO')
    assert.equal(await situacao(outraPassada.id), 'FALTOU')
    // Situação final não muda mais
    assert.equal((await pedir(passada.id, 'falta', tokenProfissional)).status, 400)
    assert.equal(await situacao(passada.id), 'REALIZADO')
  })

  test('o Prisma aceita o horário no where do update e responde P2025 quando nada casa', async () => {
    const passada = await consulta(-3, 'PENDENTE')
    await assert.rejects(
      prisma.agendamento.update({
        where: { id: passada.id, status: { in: ['PENDENTE', 'CONFIRMADO'] }, dataHora: { gt: new Date() } },
        data: { status: 'CANCELADO' }
      }),
      err => err.code === 'P2025'
    )
    assert.equal(await situacao(passada.id), 'PENDENTE')
  })

  test('update sem o id dá erro e não alcança nenhuma consulta', async () => {
    const abertas = () => prisma.agendamento.count({ where: { profissionalId: ids.profissionalId, status: 'PENDENTE' } })
    const antes = await abertas()
    await assert.rejects(prisma.agendamento.update({
      where: { id: undefined, status: { in: ['PENDENTE', 'CONFIRMADO'] } },
      data: { status: 'CANCELADO' }
    }))
    assert.equal(await abertas(), antes)
  })
})
