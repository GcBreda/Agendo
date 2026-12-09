// backend/test/entradas.test.js
// Tipos certos nas entradas. O que não é texto (objeto, lista, número) recebe 422, nunca erro 500:
// na varredura de 08/12, senha como número no login, profissional sem CRP, telefone como objeto,
// profissionalId como objeto e observações como objeto derrubavam a rota com erro 500.
// E o servidor não aceita mais pagamentoId vindo do site: toda consulta nasce Pendente.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')
const { criarBancoFalso } = require('./helpers/banco-falso')
const { proximo } = require('./helpers/datas')

const SENHA = 'senha-ficticia-123'
const segunda = proximo(1)
const profissionalId = randomUUID()
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Entradas', email: 'paciente.entradas@exemplo.test',
      cpf: '111.111.111-11', senhaHash: bcrypt.hashSync(SENHA, 4) },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Entradas', email: 'dra.entradas@exemplo.test',
      cpf: '222.222.222-22', senhaHash: bcrypt.hashSync(SENHA, 4) }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  profissionais: [{ id: profissionalId, usuarioId: 'u-pro', duracaoPadrao: 50, intervaloMin: 10, valorSessao: 160, ativo: true }],
  disponibilidades: [{ id: 'd1', profissionalId, diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '18:00', ativo: true }]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const tokenPaciente = jwt.sign({ id: 'u-pac' }, process.env.JWT_SECRET)

describe('entradas com o tipo errado recebem 422, nunca 500', () => {
  let servidor
  const pedir = (caminho, { corpo, token, metodo } = {}) => fetch(`${servidor.url}/api${caminho}`, {
    method: metodo || (corpo ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined
  })
  // Status e mensagens da resposta de validação
  const resultado = async res => {
    const corpo = await res.json().catch(() => ({}))
    return { status: res.status, mensagens: (corpo.errors || []).map(e => e.msg), corpo }
  }

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  describe('login', () => {
    test('senha como número ou objeto: 422', async () => {
      for (const senha of [12345678, { a: 1 }, ['senha-ficticia-123']]) {
        const res = await pedir('/auth/login', { corpo: { email: 'paciente.entradas@exemplo.test', senha } })
        assert.equal(res.status, 422, `senha ${JSON.stringify(senha)}`)
      }
    })

    test('a resposta 422 não repete o que foi enviado (seria a senha)', async () => {
      const { corpo } = await resultado(await pedir('/auth/login', { corpo: { email: 'paciente.entradas@exemplo.test', senha: 98765432 } }))
      assert.equal(JSON.stringify(corpo).includes('98765432'), false)
      for (const erro of corpo.errors) assert.equal('value' in erro, false)
    })

    test('login certo continua funcionando', async () => {
      const res = await pedir('/auth/login', { corpo: { email: 'paciente.entradas@exemplo.test', senha: SENHA } })
      assert.equal(res.status, 200)
    })
  })

  describe('cadastro', () => {
    let n = 0
    // Um cadastro fictício novo a cada chamada (e-mail e CPF diferentes)
    const novo = (extra = {}) => {
      n++
      const d = String(n).padStart(2, '0')
      return { nome: `Pessoa Fictícia ${n}`, email: `cadastro${n}@exemplo.test`, cpf: `333.333.3${d}-${d}`,
               senha: 'senha-ficticia-456', perfil: 'PACIENTE', ...extra }
    }

    test('profissional sem CRP e sem especialidade: 422 com as duas mensagens', async () => {
      const r = await resultado(await pedir('/auth/cadastro', { corpo: novo({ perfil: 'PROFISSIONAL' }) }))
      assert.equal(r.status, 422)
      assert.ok(r.mensagens.includes('CRP é obrigatório'))
      assert.ok(r.mensagens.includes('Especialidade inválida'))
    })

    test('profissional com especialidade fora da lista: 422', async () => {
      const r = await resultado(await pedir('/auth/cadastro', {
        corpo: novo({ perfil: 'PROFISSIONAL', crp: '06/000001', especialidade: 'ASTROLOGIA' }) }))
      assert.equal(r.status, 422)
      assert.deepEqual(r.mensagens, ['Especialidade inválida'])
    })

    test('campos com tipo errado: 422', async () => {
      const casos = [
        [{ telefone: { a: 1 } }, 'Telefone inválido'],
        [{ planoSaude: ['Plano Fictício'] }, 'Plano de saúde inválido'],
        [{ dataNascimento: '2000-02-30' }, 'Data de nascimento inválida'],
        [{ senha: { a: 1 } }, 'Senha inválida'],
        [{ nome: { a: 1 } }, 'Nome obrigatório'],
        [{ perfil: ['PACIENTE'] }, 'Perfil inválido']
      ]
      for (const [extra, mensagem] of casos) {
        const r = await resultado(await pedir('/auth/cadastro', { corpo: novo(extra) }))
        assert.equal(r.status, 422, JSON.stringify(extra))
        assert.ok(r.mensagens.includes(mensagem), `${JSON.stringify(extra)}: ${r.mensagens}`)
      }
    })

    test('paciente válido, com ou sem os opcionais: 201', async () => {
      assert.equal((await pedir('/auth/cadastro', { corpo: novo() })).status, 201)
      const comTudo = novo({ telefone: '(15) 90000-0000', planoSaude: 'Plano Fictício', dataNascimento: '1990-05-17' })
      assert.equal((await pedir('/auth/cadastro', { corpo: comTudo })).status, 201)
      // campos do profissional não são exigidos do paciente
      const telefoneVazio = novo({ telefone: '' })
      assert.equal((await pedir('/auth/cadastro', { corpo: telefoneVazio })).status, 201)
    })

    test('profissional válido: 201, com a especialidade gravada', async () => {
      const corpo = novo({ perfil: 'PROFISSIONAL', crp: '06/000002', especialidade: 'TCC' })
      const res = await pedir('/auth/cadastro', { corpo })
      assert.equal(res.status, 201)
      const { usuario } = await res.json()
      const profissional = banco._dados.profissionais.find(p => p.usuarioId === usuario.id)
      assert.equal(profissional.crp, '06/000002')
      assert.equal(profissional.especialidade, 'TCC')
    })
  })

  describe('horários livres', () => {
    test('profissionalId como objeto ou repetido: 422', async () => {
      for (const busca of [
        `profissionalId[not]=x&data=${segunda}`,
        `profissionalId=${profissionalId}&profissionalId=${profissionalId}&data=${segunda}`,
        `profissionalId=${profissionalId}&data=${segunda}&data=${segunda}`
      ]) {
        const res = await pedir(`/agendamentos/disponiveis?${busca}`, { token: tokenPaciente })
        assert.equal(res.status, 422, busca)
      }
    })

    test('pedido certo: 200', async () => {
      const res = await pedir(`/agendamentos/disponiveis?profissionalId=${profissionalId}&data=${segunda}`, { token: tokenPaciente })
      assert.equal(res.status, 200)
    })
  })

  describe('marcar consulta', () => {
    const consulta = (hora, extra = {}) =>
      ({ profissionalId, dataHora: `${segunda}T${hora}:00`, tipoSessao: 'ACOMPANHAMENTO', ...extra })
    const marcar = corpo => pedir('/agendamentos', { corpo, token: tokenPaciente })

    test('observações como objeto ou longas demais: 422', async () => {
      assert.equal((await marcar(consulta('08:00', { observacoes: { a: 1 } }))).status, 422)
      assert.equal((await marcar(consulta('08:00', { observacoes: 'x'.repeat(1001) }))).status, 422)
    })

    test('profissional, horário ou tipo como lista: 422', async () => {
      assert.equal((await marcar(consulta('08:00', { profissionalId: [profissionalId] }))).status, 422)
      assert.equal((await marcar(consulta('08:00', { dataHora: [`${segunda}T08:00:00`] }))).status, 422)
      assert.equal((await marcar(consulta('08:00', { tipoSessao: ['ACOMPANHAMENTO'] }))).status, 422)
    })

    test('pagamentoId enviado pelo site é ignorado: a consulta nasce Pendente, sem pagamento', async () => {
      const res = await marcar(consulta('09:00', { pagamentoId: randomUUID() }))
      assert.equal(res.status, 201)
      const { agendamento } = await res.json()
      const noBanco = banco._dados.agendamentos.find(a => a.id === agendamento.id)
      assert.equal(noBanco.status, 'PENDENTE')
      assert.equal(noBanco.pagamentoId, null)
    })

    test('observações em texto: 201 e gravadas', async () => {
      const res = await marcar(consulta('10:00', { observacoes: 'Primeira vez na clínica (texto fictício).' }))
      assert.equal(res.status, 201)
      const { agendamento } = await res.json()
      assert.equal(banco._dados.agendamentos.find(a => a.id === agendamento.id).observacoes, 'Primeira vez na clínica (texto fictício).')
    })
  })
})
