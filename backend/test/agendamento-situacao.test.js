// backend/test/agendamento-situacao.test.js
// Mudanças de situação de uma consulta:
// - antes do horário, o paciente ou o profissional da consulta cancelam;
// - depois do horário, só o profissional registra se o paciente compareceu (REALIZADO) ou faltou (FALTOU);
// - realizada, falta e cancelada são finais. Ninguém mexe em consulta de outra pessoa.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { randomUUID } = require('node:crypto')
const { criarBancoFalso } = require('./helpers/banco-falso')

const DIA = 864e5
const daqui = dias => new Date(Date.now() + dias * DIA) // negativo = no passado

// Uma consulta fictícia com id de verdade (a rota só aceita UUID)
const consulta = (pacienteId, profissionalId, dias, status) =>
  ({ id: randomUUID(), pacienteId, profissionalId, dataHora: daqui(dias), duracaoMin: 50, status, valor: 180 })

const c = {
  futuraPendente:      consulta('pac-1', 'p1', 2, 'PENDENTE'),
  futuraConfirmada:    consulta('pac-1', 'p1', 3, 'CONFIRMADO'),
  futuraCancelada:     consulta('pac-1', 'p1', 4, 'CANCELADO'),
  passadaRealizada:    consulta('pac-1', 'p1', -2, 'REALIZADO'),
  passadaPendente:     consulta('pac-1', 'p1', -1, 'PENDENTE'),
  passadaConfirmada:   consulta('pac-1', 'p1', -1, 'CONFIRMADO'),
  passadaParaFalta:    consulta('pac-1', 'p1', -3, 'CONFIRMADO'),
  passadaComFalta:     consulta('pac-1', 'p1', -5, 'FALTOU'),
  passadaDisputada:    consulta('pac-1', 'p1', -4, 'PENDENTE'),
  futuraDoOutro:       consulta('pac-2', 'p2', 2, 'PENDENTE'),
  passadaDoOutro:      consulta('pac-2', 'p2', -1, 'CONFIRMADO'),
}

const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Teste', email: 'paciente@situacao.test' },
    { id: 'u-pac2', perfil: 'PACIENTE', nome: 'Outra Paciente', email: 'outra@situacao.test' },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Ana Teste', email: 'ana@situacao.test' },
    { id: 'u-pro2', perfil: 'PROFISSIONAL', nome: 'Dr. Outro Teste', email: 'outro@situacao.test' }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }, { id: 'pac-2', usuarioId: 'u-pac2' }],
  profissionais: [
    { id: 'p1', usuarioId: 'u-pro', valorSessao: 180, ativo: true },
    { id: 'p2', usuarioId: 'u-pro2', valorSessao: 200, ativo: true }
  ],
  agendamentos: Object.values(c)
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const situacaoNoBanco = id => banco._dados.agendamentos.find(a => a.id === id).status

describe('situação da consulta: cancelar, compareceu e faltou', () => {
  let servidor
  // acao: 'cancelar' | 'realizar' | 'falta'; quem: id do usuário logado (ou nada)
  const pedir = (id, acao, quem) => fetch(`${servidor.url}/api/agendamentos/${id}/${acao}`, {
    method: 'PATCH',
    headers: quem ? { Authorization: `Bearer ${jwt.sign({ id: quem }, process.env.JWT_SECRET)}` } : {}
  })
  const erro = async res => (await res.json()).error

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  describe('cancelar', () => {
    test('sem login: 401; id que não é UUID: 422; consulta que não existe: 404', async () => {
      assert.equal((await pedir(c.futuraPendente.id, 'cancelar')).status, 401)
      const invalido = await pedir('abc', 'cancelar', 'u-pac')
      assert.equal(invalido.status, 422)
      assert.equal((await invalido.json()).errors[0].msg, 'Consulta inválida.')
      assert.equal((await pedir(randomUUID(), 'cancelar', 'u-pac')).status, 404)
    })

    test('o paciente cancela a própria consulta pendente antes do horário', async () => {
      const res = await pedir(c.futuraPendente.id, 'cancelar', 'u-pac')
      assert.equal(res.status, 200)
      const { agendamento } = await res.json()
      assert.equal(agendamento.status, 'CANCELADO')
      // a resposta traz só a consulta, sem os dados do paciente ou do profissional
      assert.equal('paciente' in agendamento, false)
      assert.equal('profissional' in agendamento, false)
      assert.equal(situacaoNoBanco(c.futuraPendente.id), 'CANCELADO')
    })

    test('o profissional cancela a consulta confirmada dele antes do horário', async () => {
      assert.equal((await pedir(c.futuraConfirmada.id, 'cancelar', 'u-pro')).status, 200)
      assert.equal(situacaoNoBanco(c.futuraConfirmada.id), 'CANCELADO')
    })

    test('consulta realizada não pode ser cancelada, nem pelo paciente nem pelo profissional', async () => {
      for (const quem of ['u-pac', 'u-pro']) {
        const res = await pedir(c.passadaRealizada.id, 'cancelar', quem)
        assert.equal(res.status, 400, quem)
        assert.equal(await erro(res), 'Esta consulta não pode mais ser cancelada.')
      }
      assert.equal(situacaoNoBanco(c.passadaRealizada.id), 'REALIZADO')
    })

    test('consulta com falta registrada ou já cancelada: 400', async () => {
      assert.equal((await pedir(c.passadaComFalta.id, 'cancelar', 'u-pro')).status, 400)
      assert.equal((await pedir(c.futuraCancelada.id, 'cancelar', 'u-pac')).status, 400)
      assert.equal(situacaoNoBanco(c.passadaComFalta.id), 'FALTOU')
    })

    test('depois do horário ninguém cancela: a consulta espera o registro de presença', async () => {
      for (const quem of ['u-pac', 'u-pro']) {
        assert.equal((await pedir(c.passadaPendente.id, 'cancelar', quem)).status, 400, quem)
      }
      assert.equal(situacaoNoBanco(c.passadaPendente.id), 'PENDENTE')
    })

    test('quem não é da consulta recebe 403 e nada muda', async () => {
      assert.equal((await pedir(c.futuraDoOutro.id, 'cancelar', 'u-pac')).status, 403) // outra paciente
      assert.equal((await pedir(c.futuraDoOutro.id, 'cancelar', 'u-pro')).status, 403) // outro profissional
      assert.equal(situacaoNoBanco(c.futuraDoOutro.id), 'PENDENTE')
    })
  })

  describe('registrar presença: compareceu (realizar) ou faltou (falta)', () => {
    test('paciente não registra presença: 403', async () => {
      for (const acao of ['realizar', 'falta']) {
        assert.equal((await pedir(c.passadaConfirmada.id, acao, 'u-pac')).status, 403, acao)
      }
      assert.equal(situacaoNoBanco(c.passadaConfirmada.id), 'CONFIRMADO')
    })

    test('id que não é UUID: 422', async () => {
      assert.equal((await pedir('1 or 1=1', 'falta', 'u-pro')).status, 422)
    })

    test('o profissional registra a falta depois do horário', async () => {
      const res = await pedir(c.passadaParaFalta.id, 'falta', 'u-pro')
      assert.equal(res.status, 200)
      assert.equal((await res.json()).agendamento.status, 'FALTOU')
      assert.equal(situacaoNoBanco(c.passadaParaFalta.id), 'FALTOU')
    })

    test('o profissional registra que o paciente compareceu depois do horário', async () => {
      assert.equal((await pedir(c.passadaConfirmada.id, 'realizar', 'u-pro')).status, 200)
      assert.equal(situacaoNoBanco(c.passadaConfirmada.id), 'REALIZADO')
    })

    test('antes do horário: 400, a consulta ainda não aconteceu', async () => {
      const amanha = consulta('pac-1', 'p1', 1, 'PENDENTE')
      banco._dados.agendamentos.push(amanha)
      for (const acao of ['realizar', 'falta']) {
        const res = await pedir(amanha.id, acao, 'u-pro')
        assert.equal(res.status, 400, acao)
        assert.equal(await erro(res), 'A consulta ainda não aconteceu.')
      }
      assert.equal(situacaoNoBanco(amanha.id), 'PENDENTE')
    })

    test('situação final não muda mais: falta não vira realizada, realizada não vira falta', async () => {
      const r1 = await pedir(c.passadaComFalta.id, 'realizar', 'u-pro')
      assert.equal(r1.status, 400)
      assert.equal(await erro(r1), 'Esta consulta já foi registrada ou cancelada.')
      assert.equal((await pedir(c.passadaRealizada.id, 'falta', 'u-pro')).status, 400)
      assert.equal(situacaoNoBanco(c.passadaComFalta.id), 'FALTOU')
      assert.equal(situacaoNoBanco(c.passadaRealizada.id), 'REALIZADO')
    })

    test('profissional de outra consulta: 403 e nada muda', async () => {
      for (const acao of ['realizar', 'falta']) {
        assert.equal((await pedir(c.passadaDoOutro.id, acao, 'u-pro')).status, 403, acao)
      }
      assert.equal(situacaoNoBanco(c.passadaDoOutro.id), 'CONFIRMADO')
    })

    test('se outro pedido mudou a consulta entre a conferência e a gravação, nada é gravado', async () => {
      // Simula dois pedidos ao mesmo tempo: a rota lê PENDENTE e, logo depois da leitura,
      // outro pedido grava REALIZADO. A gravação condicional não pode trocar REALIZADO por FALTOU.
      const original = banco.agendamento.findUnique
      banco.agendamento.findUnique = async args => {
        banco.agendamento.findUnique = original
        const lida = await original(args)
        banco._dados.agendamentos.find(a => a.id === args.where.id).status = 'REALIZADO'
        return lida
      }
      const res = await pedir(c.passadaDisputada.id, 'falta', 'u-pro')
      assert.equal(res.status, 400)
      assert.equal(situacaoNoBanco(c.passadaDisputada.id), 'REALIZADO')
    })
  })
})
