// backend/test/perfil-profissional.test.js
// Perfil do profissional (Dia 27): só o profissional logado lê e muda o próprio perfil, e só valores
// válidos entram. Campos que não são do perfil (crp, ativo, usuarioId...) são ignorados.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.
// O teste perfil-banco.test.js confere as mesmas gravações no Prisma de verdade.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { criarBancoFalso } = require('./helpers/banco-falso')

const SEM_ENDERECO = {
  modalidade: null, enderecoCep: null, enderecoRua: null, enderecoNumero: null, enderecoComplemento: null,
  enderecoBairro: null, enderecoCidade: null, enderecoUf: null
}
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Profissional Um', email: 'um@perfil.test', telefone: '(15) 3000-0001' },
    { id: 'u-pro2', perfil: 'PROFISSIONAL', nome: 'Profissional Dois', email: 'dois@perfil.test', telefone: '(15) 3000-0002' },
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Teste', email: 'paciente@perfil.test', telefone: null },
    // Perfil de profissional sem a linha em "profissionais" (cadastro quebrado): a rota responde 404
    { id: 'u-sem', perfil: 'PROFISSIONAL', nome: 'Sem Cadastro', email: 'sem@perfil.test', telefone: null }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  profissionais: [
    { id: 'pro-1', usuarioId: 'u-pro', crp: '06/00001', especialidade: 'TCC', valorSessao: 180, duracaoPadrao: 50,
      bio: null, ativo: true, ...SEM_ENDERECO },
    { id: 'pro-2', usuarioId: 'u-pro2', crp: '06/00002', especialidade: 'TCC', valorSessao: 200, duracaoPadrao: 50,
      bio: 'Apresentação do dois', ativo: true, ...SEM_ENDERECO, modalidade: 'PRESENCIAL', enderecoRua: 'Rua Fictícia',
      enderecoNumero: '10', enderecoBairro: 'Centro', enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP' }
  ]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const token = id => jwt.sign({ id }, process.env.JWT_SECRET)
const MENSAGEM_VALOR = 'Valor da sessão inválido: use de 1,00 a 10.000,00.'
const ENDERECO_VALIDO = {
  modalidade: 'PRESENCIAL', enderecoRua: 'Avenida Fictícia', enderecoNumero: '100', enderecoComplemento: 'Sala 2',
  enderecoBairro: 'Jardim Fictício', enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP', enderecoCep: '18000-000'
}

describe('perfil do profissional (Dia 27)', () => {
  let servidor
  const pedir = (quem, metodo = 'GET', corpo) => fetch(`${servidor.url}/api/profissionais/me`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(quem ? { Authorization: `Bearer ${token(quem)}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo)
  })
  const salvar = (corpo, quem = 'u-pro') => pedir(quem, 'PATCH', corpo)
  const registro = id => banco._dados.profissionais.find(p => p.id === id)
  const usuario = id => banco._dados.usuarios.find(u => u.id === id)

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  test('sem login: 401; paciente: 403, para ler e para salvar', async () => {
    assert.equal((await pedir(null)).status, 401)
    assert.equal((await pedir(null, 'PATCH', { bio: 'x' })).status, 401)
    assert.equal((await pedir('u-pac')).status, 403)
    assert.equal((await salvar({ bio: 'x' }, 'u-pac')).status, 403)
    assert.equal(registro('pro-1').bio, null)
  })

  test('perfil de profissional sem cadastro de profissional: 404, sem gravar nada', async () => {
    assert.equal((await pedir('u-sem')).status, 404)
    const res = await salvar({ telefone: '(15) 99999-0000' }, 'u-sem')
    assert.equal(res.status, 404)
    assert.deepEqual(await res.json(), { error: 'Perfil não encontrado.' })
    assert.equal(usuario('u-sem').telefone, null)
  })

  test('o profissional lê o próprio perfil, com o telefone que fica em usuarios', async () => {
    const res = await pedir('u-pro')
    assert.equal(res.status, 200)
    assert.deepEqual((await res.json()).perfil, { telefone: '(15) 3000-0001', bio: null, valorSessao: 180, ...SEM_ENDERECO })
  })

  test('salva telefone, apresentação e valor; o que não vem no pedido fica como está', async () => {
    let res = await salvar({ telefone: '  (15) 99999-0000 ', bio: '  Atendo adultos.\nPrimeira linha e segunda.  ', valorSessao: '200.5' })
    assert.equal(res.status, 200)
    assert.deepEqual((await res.json()).perfil, {
      telefone: '(15) 99999-0000', bio: 'Atendo adultos.\nPrimeira linha e segunda.', valorSessao: '200.50', ...SEM_ENDERECO
    })
    res = await salvar({ bio: 'Atendo adultos e adolescentes.' })
    assert.equal(res.status, 200)
    assert.equal(usuario('u-pro').telefone, '(15) 99999-0000') // não veio: não mudou
    assert.equal(registro('pro-1').valorSessao, '200.50')
    assert.equal(registro('pro-1').bio, 'Atendo adultos e adolescentes.')
    res = await salvar({ valorSessao: 175 })
    assert.equal(res.status, 200)
    assert.equal(registro('pro-1').valorSessao, '175.00')
  })

  test('"" e null apagam os campos opcionais, e "   " conta como em branco', async () => {
    const res = await salvar({ telefone: '', bio: '   ' })
    assert.equal(res.status, 200)
    assert.equal(usuario('u-pro').telefone, null)
    assert.equal(registro('pro-1').bio, null)
    assert.equal((await salvar({ telefone: null })).status, 200)
    assert.equal(usuario('u-pro').telefone, null)
  })

  test('presencial exige o endereço; com ele, grava UF em maiúscula e CEP com hífen', async () => {
    let res = await salvar({ modalidade: 'PRESENCIAL' })
    assert.equal(res.status, 422)
    assert.deepEqual((await res.json()).errors.map(e => e.msg).sort(), [
      'Escolha a UF.', 'Informe a cidade.', 'Informe a rua ou avenida do consultório.', 'Informe o bairro.',
      'Informe o número (ou "s/n").'
    ])
    assert.equal(registro('pro-1').modalidade, null)

    res = await salvar({ ...ENDERECO_VALIDO, modalidade: 'PRESENCIAL_E_ONLINE', enderecoNumero: 's/n', enderecoUf: 'sp', enderecoCep: '18000000', enderecoComplemento: '' })
    assert.equal(res.status, 200)
    const { perfil } = await res.json()
    assert.equal(perfil.modalidade, 'PRESENCIAL_E_ONLINE')
    assert.equal(perfil.enderecoUf, 'SP')
    assert.equal(perfil.enderecoCep, '18000-000')
    assert.equal(perfil.enderecoNumero, 's/n')
    assert.equal(perfil.enderecoComplemento, null)
  })

  test('quem passa a atender só on-line fica sem endereço, mesmo que ele venha no pedido', async () => {
    assert.equal((await salvar(ENDERECO_VALIDO)).status, 200)
    assert.equal(registro('pro-1').enderecoRua, 'Avenida Fictícia')
    const res = await salvar({ ...ENDERECO_VALIDO, modalidade: 'ONLINE' })
    assert.equal(res.status, 200)
    const { perfil } = await res.json()
    assert.deepEqual(Object.fromEntries(Object.keys(SEM_ENDERECO).map(c => [c, perfil[c]])), { ...SEM_ENDERECO, modalidade: 'ONLINE' })
    for (const campo of Object.keys(SEM_ENDERECO).filter(c => c !== 'modalidade')) assert.equal(registro('pro-1')[campo], null, campo)
  })

  test('endereço sem a forma de atendimento é recusado', async () => {
    const res = await salvar({ enderecoCidade: 'Outra Cidade' })
    assert.equal(res.status, 422)
    assert.ok((await res.json()).errors.some(e => e.msg === 'Envie a forma de atendimento junto com o endereço.'))
    assert.equal(registro('pro-1').enderecoCidade, null)
  })

  test('ninguém altera o perfil de outra pessoa: id e usuarioId no corpo são ignorados', async () => {
    const antes = structuredClone(registro('pro-2'))
    const res = await salvar({ id: 'pro-2', usuarioId: 'u-pro2', profissionalId: 'pro-2', bio: 'Só a minha muda' })
    assert.equal(res.status, 200)
    assert.equal(registro('pro-1').bio, 'Só a minha muda')
    assert.deepEqual(registro('pro-2'), antes)
    assert.equal(usuario('u-pro2').telefone, '(15) 3000-0002')
  })

  test('campos que não são do perfil são ignorados (atribuição em massa)', async () => {
    const res = await salvar({
      crp: '06/99999', ativo: false, especialidade: 'PSICANALISE', duracaoPadrao: 5, perfil: 'PACIENTE',
      senhaHash: 'troca', email: 'outro@perfil.test', usuario: { update: { perfil: 'PACIENTE' } }, valorSessao: 190
    })
    assert.equal(res.status, 200)
    const p = registro('pro-1')
    assert.deepEqual([p.crp, p.ativo, p.especialidade, p.duracaoPadrao, p.valorSessao], ['06/00001', true, 'TCC', 50, '190.00'])
    const u = usuario('u-pro')
    assert.deepEqual([u.perfil, u.email, u.senhaHash], ['PROFISSIONAL', 'um@perfil.test', undefined])
  })

  test('valores inválidos recebem 422, sem repetir o valor na resposta, e nada muda', async () => {
    const antes = structuredClone({ p: registro('pro-1'), u: usuario('u-pro') })
    const casos = [
      [{ telefone: 123 }, 'Telefone inválido'],
      [{ telefone: { set: null } }, 'Telefone inválido'],
      [{ telefone: ['(15) 1'] }, 'Telefone inválido'],
      [{ telefone: 'liga pra mim' }, 'Telefone inválido'],
      [{ telefone: '1'.repeat(21) }, 'Telefone inválido'],
      [{ bio: false }, 'Apresentação inválida.'],
      [{ bio: 'x'.repeat(501) }, 'Apresentação: até 500 caracteres.'],
      [{ valorSessao: null }, MENSAGEM_VALOR],
      [{ valorSessao: '' }, MENSAGEM_VALOR],
      [{ valorSessao: '180,50' }, MENSAGEM_VALOR],
      [{ valorSessao: '1e2' }, MENSAGEM_VALOR],
      [{ valorSessao: -10 }, MENSAGEM_VALOR],
      [{ valorSessao: 0 }, MENSAGEM_VALOR],
      [{ valorSessao: 0.5 }, MENSAGEM_VALOR],
      [{ valorSessao: 10000.01 }, MENSAGEM_VALOR],
      [{ valorSessao: '180.555' }, MENSAGEM_VALOR],
      [{ valorSessao: [180] }, MENSAGEM_VALOR],
      [{ valorSessao: { increment: 100 } }, MENSAGEM_VALOR],
      [{ modalidade: 'VIDEO' }, 'Forma de atendimento inválida.'],
      [{ modalidade: null }, 'Forma de atendimento inválida.'],
      [{ modalidade: ['ONLINE'] }, 'Forma de atendimento inválida.'],
      [{ ...ENDERECO_VALIDO, enderecoUf: 'XX' }, 'UF inválida.'],
      [{ ...ENDERECO_VALIDO, enderecoUf: { in: ['SP'] } }, 'UF inválida.'],
      [{ ...ENDERECO_VALIDO, enderecoCep: '1800-000' }, 'CEP inválido: use 00000-000.'],
      [{ ...ENDERECO_VALIDO, enderecoRua: 'r'.repeat(121) }, 'Rua inválida: até 120 caracteres.'],
      [{ ...ENDERECO_VALIDO, enderecoBairro: 0 }, 'Bairro inválido: até 80 caracteres.']
    ]
    for (const [corpo, mensagem] of casos) {
      const res = await salvar(corpo)
      assert.equal(res.status, 422, JSON.stringify(corpo))
      const texto = await res.text()
      assert.ok(JSON.parse(texto).errors.some(e => e.msg === mensagem), `${mensagem} em ${JSON.stringify(corpo)}`)
      assert.ok(!texto.includes('liga pra mim'), 'a resposta não repete o valor enviado')
    }
    assert.deepEqual({ p: registro('pro-1'), u: usuario('u-pro') }, antes)
  })
})
