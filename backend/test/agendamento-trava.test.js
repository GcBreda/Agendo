// backend/test/agendamento-trava.test.js
// Dia 20 (itens 5 e 7 da revisão do PR #3).
// - Ao marcar consulta, o servidor trava o profissional (SELECT ... FOR UPDATE) e só DEPOIS lê a grade,
//   a duração e o preço dele, dentro da transação. Antes lia antes da trava: uma mudança feita nesse meio
//   tempo não era vista. E, sem a trava, o teste de 12 pedidos continuava passando, porque o índice do
//   banco segura sozinho: estes testes falham se a trava sumir ou se a leitura voltar para antes dela.
// - Ao mudar a situação, o horário vai no "where" da gravação, junto com o id e a situação esperada.
//   Se o horário de início passar entre a conferência e a gravação, nada é gravado.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { randomUUID } = require('node:crypto')
const { criarBancoFalso } = require('./helpers/banco-falso')
const { proximo } = require('./helpers/datas')

const segunda = proximo(1)
const profissionalId = randomUUID()
const MINUTO = 60e3
const daqui = ms => new Date(Date.now() + ms) // negativo = no passado
const consulta = (dataHora, status) =>
  ({ id: randomUUID(), pacienteId: 'pac-1', profissionalId, dataHora, duracaoMin: 50, status, valor: 160 })
const c = {
  paraCancelar:   consulta(daqui(-MINUTO), 'PENDENTE'),     // no banco, já começou
  paraPresenca:   consulta(daqui(60 * MINUTO), 'CONFIRMADO'), // no banco, ainda não começou
  futura:         consulta(daqui(2 * 864e5), 'PENDENTE'),
  passada:        consulta(daqui(-2 * 864e5), 'CONFIRMADO')
}

const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Trava', email: 'paciente.trava@exemplo.test' },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Trava', email: 'dra.trava@exemplo.test' }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  profissionais: [{ id: profissionalId, usuarioId: 'u-pro', duracaoPadrao: 50, intervaloMin: 10, valorSessao: 160, ativo: true }],
  disponibilidades: [{ id: 'd1', profissionalId, diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '18:00', ativo: true }],
  agendamentos: Object.values(c)
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

// Espiões: o que acontece, em ordem, e se foi dentro da transação
const eventos = []
let naTransacao = false
let aoTravar = null // o que "outro pedido" faz enquanto este espera a trava
const transacao = banco.$transaction
banco.$transaction = async operacoes => {
  if (typeof operacoes !== 'function') return transacao(operacoes)
  naTransacao = true
  try { return await transacao(operacoes) } finally { naTransacao = false }
}
const queryRaw = banco.$queryRaw
banco.$queryRaw = async (partes, ...valores) => {
  if (/FOR\s+UPDATE/i.test([].concat(partes).join('?'))) {
    eventos.push({ o: 'trava', naTransacao, id: valores[0] })
    if (aoTravar) { aoTravar(); aoTravar = null }
  }
  return queryRaw(partes, ...valores)
}
const lerProfissional = banco.profissional.findUnique
banco.profissional.findUnique = async args => {
  eventos.push({ o: 'le-profissional', naTransacao })
  return lerProfissional(args)
}

const { test, describe, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const token = id => jwt.sign({ id }, process.env.JWT_SECRET)
const situacao = id => banco._dados.agendamentos.find(a => a.id === id).status

describe('trava antes da leitura e horário na gravação (Dia 20)', () => {
  let servidor
  const pedir = (caminho, { corpo, quem, metodo = 'POST' }) => fetch(`${servidor.url}/api${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(quem)}` },
    body: JSON.stringify(corpo || {})
  })
  const marcar = hora => pedir('/agendamentos', {
    quem: 'u-pac', corpo: { profissionalId, dataHora: `${segunda}T${hora}:00`, tipoSessao: 'ACOMPANHAMENTO' }
  })

  before(async () => { servidor = await subirApp(app) })
  beforeEach(() => { eventos.length = 0 })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  describe('marcar consulta', () => {
    test('a trava vem primeiro, e o profissional é lido depois dela, dentro da transação', async () => {
      const res = await marcar('09:00')
      assert.equal(res.status, 201)
      const iTrava = eventos.findIndex(e => e.o === 'trava')
      assert.ok(iTrava >= 0, 'a trava (SELECT ... FOR UPDATE) sumiu')
      assert.equal(eventos[iTrava].naTransacao, true)
      assert.equal(eventos[iTrava].id, profissionalId)
      const leituras = eventos.filter(e => e.o === 'le-profissional')
      assert.ok(leituras.length > 0)
      for (const leitura of leituras) {
        assert.ok(leitura.naTransacao && eventos.indexOf(leitura) > iTrava,
          'o profissional foi lido antes da trava ou fora da transação')
      }
    })

    test('o preço gravado é o de depois da trava', async () => {
      // Outro pedido muda o preço enquanto este espera a trava: a consulta precisa nascer com o novo
      aoTravar = () => { banco._dados.profissionais[0].valorSessao = 250 }
      const res = await marcar('10:00')
      assert.equal(res.status, 201)
      const { agendamento } = await res.json()
      assert.equal(Number(agendamento.valor), 250)
      banco._dados.profissionais[0].valorSessao = 160
    })

    test('profissional que não existe: 404, como antes', async () => {
      const res = await pedir('/agendamentos', {
        quem: 'u-pac', corpo: { profissionalId: randomUUID(), dataHora: `${segunda}T11:00:00`, tipoSessao: 'ACOMPANHAMENTO' }
      })
      assert.equal(res.status, 404)
    })

    test('horário fora do minuto cheio: 400, como antes', async () => {
      const res = await pedir('/agendamentos', {
        quem: 'u-pac', corpo: { profissionalId, dataHora: `${segunda}T11:00:30`, tipoSessao: 'ACOMPANHAMENTO' }
      })
      assert.equal(res.status, 400)
    })
  })

  describe('mudar a situação', () => {
    // A conferência vê a consulta como estava; a gravação encontra o banco como está agora
    const lerComo = (id, dataHora) => {
      const original = banco.agendamento.findUnique
      banco.agendamento.findUnique = async args => {
        banco.agendamento.findUnique = original
        const lida = await original(args)
        return args.where.id === id ? { ...lida, dataHora } : lida
      }
    }

    test('cancelar: se o início passou entre a conferência e a gravação, nada é gravado', async () => {
      lerComo(c.paraCancelar.id, daqui(60 * MINUTO)) // a conferência viu a consulta ainda por começar
      const res = await pedir(`/agendamentos/${c.paraCancelar.id}/cancelar`, { quem: 'u-pac', metodo: 'PATCH' })
      assert.equal(res.status, 400)
      assert.equal(situacao(c.paraCancelar.id), 'PENDENTE')
    })

    test('presença: se a consulta ainda não começou no banco, nada é gravado', async () => {
      lerComo(c.paraPresenca.id, daqui(-MINUTO)) // a conferência viu a consulta já começada
      const res = await pedir(`/agendamentos/${c.paraPresenca.id}/realizar`, { quem: 'u-pro', metodo: 'PATCH' })
      assert.equal(res.status, 400)
      assert.equal(situacao(c.paraPresenca.id), 'CONFIRMADO')
    })

    test('a gravação leva o id, a situação em aberto e o horário no "where"', async () => {
      const chamadas = []
      const update = banco.agendamento.update
      banco.agendamento.update = async args => { chamadas.push(args.where); return update(args) }
      try {
        assert.equal((await pedir(`/agendamentos/${c.futura.id}/cancelar`, { quem: 'u-pac', metodo: 'PATCH' })).status, 200)
        assert.equal((await pedir(`/agendamentos/${c.passada.id}/falta`, { quem: 'u-pro', metodo: 'PATCH' })).status, 200)
      } finally {
        banco.agendamento.update = update
      }
      const [cancelar, falta] = chamadas
      assert.equal(cancelar.id, c.futura.id)
      assert.deepEqual(cancelar.status, { in: ['PENDENTE', 'CONFIRMADO'] })
      assert.ok(cancelar.dataHora.gt instanceof Date, 'cancelar: falta o horário (gt) no where')
      assert.equal(falta.id, c.passada.id)
      assert.ok(falta.dataHora.lte instanceof Date, 'presença ou falta: falta o horário (lte) no where')
      assert.equal(situacao(c.futura.id), 'CANCELADO')
      assert.equal(situacao(c.passada.id), 'FALTOU')
    })
  })
})
