// backend/test/profissionais-publico.test.js
// Dia 18 (LGPD, art. 6º: necessidade). A lista pública de profissionais, que qualquer pessoa vê sem
// login, manda só o que o Agendar mostra: o e-mail, o usuarioId e o criadoEm saíram. A rota
// GET /api/profissionais/:id saiu (decisão de 15/12). E a lista de consultas não manda mais ao
// paciente o e-mail do profissional.
// Dia 27: a lista pública ganha a forma de atendimento e o bairro, a cidade e a UF do consultório,
// mas nunca a rua, o número, o complemento, o CEP ou o telefone. E a lista de consultas passa a
// mandar do profissional só o id e o nome (lista explícita no lugar do include).
// Dia 29: para o paciente, a lista de consultas traz também onde é a consulta; rua, número,
// complemento e CEP só nas consultas em aberto.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { randomUUID } = require('node:crypto')
const { criarBancoFalso } = require('./helpers/banco-falso')

const ATIVO = randomUUID()
const INATIVO = randomUUID()
const criadoEm = new Date('2026-11-01T12:00:00Z')
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Lista Pública', email: 'dra.lista@exemplo.test', cpf: '444.444.444-44',
      telefone: '(15) 3333-4444' },
    { id: 'u-ina', perfil: 'PROFISSIONAL', nome: 'Dr. Inativo', email: 'dr.inativo@exemplo.test', cpf: '555.555.555-55' },
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Lista', email: 'paciente.lista@exemplo.test', cpf: '666.666.666-66' }
  ],
  profissionais: [
    { id: ATIVO, usuarioId: 'u-pro', crp: '06/000010', especialidade: 'TCC', bio: 'Bio fictícia.',
      valorSessao: 180, duracaoPadrao: 50, intervaloMin: 10, ativo: true, criadoEm,
      modalidade: 'PRESENCIAL_E_ONLINE', enderecoRua: 'Rua Escondida da Lista', enderecoNumero: '4321',
      enderecoComplemento: 'Casa dos fundos', enderecoCep: '18999-111', enderecoBairro: 'Bairro Fictício',
      enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP' },
    { id: INATIVO, usuarioId: 'u-ina', crp: '06/000011', especialidade: 'TCC', bio: null,
      valorSessao: 150, duracaoPadrao: 50, intervaloMin: 10, ativo: false, criadoEm }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  agendamentos: [
    { id: randomUUID(), pacienteId: 'pac-1', profissionalId: ATIVO, dataHora: new Date('2026-12-21T13:00:00Z'),
      duracaoMin: 50, valor: 180, tipoSessao: 'TCC', status: 'PENDENTE', pagamentoId: null },
    { id: randomUUID(), pacienteId: 'pac-1', profissionalId: ATIVO, dataHora: new Date('2026-12-01T13:00:00Z'),
      duracaoMin: 50, valor: 180, tipoSessao: 'TCC', status: 'REALIZADO', pagamentoId: null }
  ]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

describe('lista pública de profissionais sem e-mail, e /:id fora (Dia 18)', () => {
  let servidor
  const pedir = (caminho, token) => fetch(`${servidor.url}/api${caminho}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('sem login, a lista traz só os campos públicos e só profissionais ativos', async () => {
    const res = await pedir('/profissionais')
    assert.equal(res.status, 200)
    const { profissionais } = await res.json()
    assert.deepEqual(profissionais, [{
      id: ATIVO, crp: '06/000010', especialidade: 'TCC', bio: 'Bio fictícia.', valorSessao: 180, duracaoPadrao: 50,
      modalidade: 'PRESENCIAL_E_ONLINE', enderecoBairro: 'Bairro Fictício', enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP',
      usuario: { nome: 'Dra. Lista Pública' } // o formato que o Agendar lê (p.usuario?.nome)
    }])
  })

  test('a resposta não tem e-mail, usuarioId nem criadoEm em lugar nenhum', async () => {
    const texto = await (await pedir('/profissionais')).text()
    for (const proibido of ['dra.lista@exemplo.test', 'email', 'usuarioId', 'criadoEm', 'u-pro', 'intervaloMin',
      'Rua Escondida da Lista', '4321', 'Casa dos fundos', '18999-111', 'enderecoRua', 'enderecoCep', '3333-4444', 'telefone']) {
      assert.equal(texto.includes(proibido), false, `a resposta tem "${proibido}"`)
    }
  })

  test('GET /api/profissionais/:id saiu: 404', async () => {
    assert.equal((await pedir(`/profissionais/${ATIVO}`)).status, 404)
  })

  test('Meus horários continua pedindo login', async () => {
    assert.equal((await pedir('/profissionais/me/horarios')).status, 401)
  })

  test('na lista de consultas, o paciente recebe o nome do profissional, sem o e-mail', async () => {
    const token = jwt.sign({ id: 'u-pac' }, process.env.JWT_SECRET)
    const res = await pedir('/agendamentos', token)
    assert.equal(res.status, 200)
    const { agendamentos } = await res.json()
    assert.equal(agendamentos.length, 2)
    assert.deepEqual(agendamentos[0].profissional.usuario, { nome: 'Dra. Lista Pública' })
    assert.equal(JSON.stringify(agendamentos).includes('dra.lista@exemplo.test'), false)
  })

  test('nas consultas, do profissional só vai a lista explícita: coluna nova não sai sem querer (Dias 27 e 29)', async () => {
    const consultas = async quem => (await (await pedir('/agendamentos', jwt.sign({ id: quem }, process.env.JWT_SECRET))).json()).agendamentos
    const PUBLICO = { modalidade: 'PRESENCIAL_E_ONLINE', enderecoBairro: 'Bairro Fictício', enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP' }
    const nome = { id: ATIVO, usuario: { nome: 'Dra. Lista Pública' } }

    // Paciente: na consulta em aberto, o endereço inteiro; na realizada, só a parte pública
    const doPaciente = await consultas('u-pac')
    assert.deepEqual(doPaciente.find(a => a.status === 'PENDENTE').profissional, {
      ...nome, ...PUBLICO, enderecoRua: 'Rua Escondida da Lista', enderecoNumero: '4321',
      enderecoComplemento: 'Casa dos fundos', enderecoCep: '18999-111'
    })
    assert.deepEqual(doPaciente.find(a => a.status === 'REALIZADO').profissional, { ...nome, ...PUBLICO })

    // Profissional: na própria lista, só o id e o nome
    const doProfissional = await consultas('u-pro')
    for (const a of doProfissional) assert.deepEqual(a.profissional, nome)

    for (const [quem, lista] of [['u-pac', doPaciente], ['u-pro', doProfissional]]) {
      const texto = JSON.stringify(lista)
      for (const proibido of ['3333-4444', '444.444.444-44', '06/000010', 'Bio fictícia']) {
        assert.equal(texto.includes(proibido), false, `${quem}: a lista de consultas tem "${proibido}"`)
      }
    }
  })
})
