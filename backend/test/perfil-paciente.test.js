// backend/test/perfil-paciente.test.js
// Cadastro do paciente (Dia 27): só o paciente logado lê e muda o próprio telefone e o plano de saúde.
// Outros campos (data de nascimento, carteirinha, observações, ids) são ignorados.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { criarBancoFalso } = require('./helpers/banco-falso')

const nascimento = new Date('1990-05-20T00:00:00Z')
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Um', email: 'um@paciente.test', telefone: '(15) 3000-1001' },
    { id: 'u-pac2', perfil: 'PACIENTE', nome: 'Paciente Dois', email: 'dois@paciente.test', telefone: '(15) 3000-1002' },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Profissional', email: 'pro@paciente.test', telefone: null },
    { id: 'u-sem', perfil: 'PACIENTE', nome: 'Sem Cadastro', email: 'sem@paciente.test', telefone: null }
  ],
  pacientes: [
    { id: 'pac-1', usuarioId: 'u-pac', planoSaude: 'Plano Fictício', dataNascimento: nascimento,
      numeroCarteirinha: '000-FICTICIO', observacoes: null },
    { id: 'pac-2', usuarioId: 'u-pac2', planoSaude: null, dataNascimento: null, numeroCarteirinha: null, observacoes: null }
  ],
  profissionais: [{ id: 'pro-1', usuarioId: 'u-pro', ativo: true }]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const token = id => jwt.sign({ id }, process.env.JWT_SECRET)

describe('cadastro do paciente (Dia 27)', () => {
  let servidor
  const pedir = (quem, metodo = 'GET', corpo) => fetch(`${servidor.url}/api/pacientes/me`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(quem ? { Authorization: `Bearer ${token(quem)}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo)
  })
  const salvar = (corpo, quem = 'u-pac') => pedir(quem, 'PATCH', corpo)
  const paciente = id => banco._dados.pacientes.find(p => p.id === id)
  const usuario = id => banco._dados.usuarios.find(u => u.id === id)

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('sem login: 401; profissional: 403, para ler e para salvar', async () => {
    assert.equal((await pedir(null)).status, 401)
    assert.equal((await pedir(null, 'PATCH', { planoSaude: 'x' })).status, 401)
    assert.equal((await pedir('u-pro')).status, 403)
    assert.equal((await salvar({ planoSaude: 'x' }, 'u-pro')).status, 403)
  })

  test('perfil de paciente sem cadastro de paciente: 404', async () => {
    assert.equal((await pedir('u-sem')).status, 404)
    assert.equal((await salvar({ telefone: '(15) 1111-2222' }, 'u-sem')).status, 404)
    assert.equal(usuario('u-sem').telefone, null)
  })

  test('o paciente lê o próprio cadastro, só com o que a tela usa', async () => {
    const res = await pedir('u-pac')
    assert.equal(res.status, 200)
    assert.deepEqual((await res.json()).paciente, {
      planoSaude: 'Plano Fictício',
      usuario: { nome: 'Paciente Um', email: 'um@paciente.test', telefone: '(15) 3000-1001' }
    })
  })

  test('salva telefone e plano; o que não vem fica como está; "" apaga', async () => {
    let res = await salvar({ telefone: ' (15) 98888-7777 ', planoSaude: '  Outro Plano Fictício ' })
    assert.equal(res.status, 200)
    assert.deepEqual((await res.json()).paciente, {
      planoSaude: 'Outro Plano Fictício',
      usuario: { nome: 'Paciente Um', email: 'um@paciente.test', telefone: '(15) 98888-7777' }
    })
    res = await salvar({ planoSaude: '' })
    assert.equal(res.status, 200)
    assert.equal(paciente('pac-1').planoSaude, null)
    assert.equal(usuario('u-pac').telefone, '(15) 98888-7777') // não veio: não mudou
    assert.equal((await salvar({ telefone: null })).status, 200)
    assert.equal(usuario('u-pac').telefone, null)
  })

  test('ninguém altera o cadastro de outra pessoa: ids no corpo são ignorados', async () => {
    const antes = structuredClone({ p: paciente('pac-2'), u: usuario('u-pac2') })
    const res = await salvar({ id: 'pac-2', usuarioId: 'u-pac2', pacienteId: 'pac-2', planoSaude: 'Só o meu' })
    assert.equal(res.status, 200)
    assert.equal(paciente('pac-1').planoSaude, 'Só o meu')
    assert.deepEqual({ p: paciente('pac-2'), u: usuario('u-pac2') }, antes)
  })

  test('campos que não são do cadastro são ignorados (atribuição em massa)', async () => {
    const res = await salvar({
      dataNascimento: '2001-01-01', numeroCarteirinha: 'TROCADA', observacoes: 'texto', perfil: 'PROFISSIONAL',
      email: 'outro@paciente.test', nome: 'Outro Nome', usuario: { update: { perfil: 'PROFISSIONAL' } }, telefone: '(15) 2222-3333'
    })
    assert.equal(res.status, 200)
    const p = paciente('pac-1')
    assert.deepEqual([p.dataNascimento.toISOString(), p.numeroCarteirinha, p.observacoes],
      [nascimento.toISOString(), '000-FICTICIO', null])
    const u = usuario('u-pac')
    assert.deepEqual([u.perfil, u.email, u.nome, u.telefone], ['PACIENTE', 'um@paciente.test', 'Paciente Um', '(15) 2222-3333'])
  })

  test('valores inválidos recebem 422, e nada muda', async () => {
    const antes = structuredClone({ p: paciente('pac-1'), u: usuario('u-pac') })
    const casos = [
      [{ telefone: 15999990000 }, 'Telefone inválido'],
      [{ telefone: { not: null } }, 'Telefone inválido'],
      [{ telefone: 'meu número' }, 'Telefone inválido'],
      [{ telefone: '9'.repeat(21) }, 'Telefone inválido'],
      [{ planoSaude: false }, 'Plano de saúde inválido'],
      [{ planoSaude: ['Plano'] }, 'Plano de saúde inválido'],
      [{ planoSaude: 'p'.repeat(101) }, 'Plano de saúde inválido']
    ]
    for (const [corpo, mensagem] of casos) {
      const res = await salvar(corpo)
      assert.equal(res.status, 422, JSON.stringify(corpo))
      assert.ok((await res.json()).errors.some(e => e.msg === mensagem), `${mensagem} em ${JSON.stringify(corpo)}`)
    }
    assert.deepEqual({ p: paciente('pac-1'), u: usuario('u-pac') }, antes)
  })
})
