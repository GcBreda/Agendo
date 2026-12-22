// backend/test/admin.test.js
// Falhas 5 e 6 do diagnóstico de 22/12: CRP inventado não aparece para os pacientes até o administrador
// aprovar, e o profissional recebe do paciente só o que a tela usa.
// Roda sem PostgreSQL (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'
const { randomUUID } = require('node:crypto')
const { criarBancoFalso } = require('./helpers/banco-falso')

const PRO = randomUUID()
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-adm', perfil: 'ADMIN', nome: 'Administração', email: 'adm@admin.test' },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Aprovada', email: 'pro@admin.test' },
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente', email: 'pac@admin.test' }
  ],
  profissionais: [{ id: PRO, usuarioId: 'u-pro', crp: '06/1', especialidade: 'TCC', valorSessao: 100, duracaoPadrao: 50, ativo: true, situacao: 'APROVADO', criadoEm: new Date() }],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac', planoSaude: 'Plano Fictício', dataNascimento: new Date('1990-05-06'),
    numeroCarteirinha: 'CARTEIRA-SECRETA', observacoes: 'OBS-SECRETA' }],
  agendamentos: [{ id: randomUUID(), pacienteId: 'pac-1', profissionalId: PRO, dataHora: new Date('2027-01-04T13:00:00Z'), duracaoMin: 50, valor: 100, tipoSessao: 'TCC', status: 'PENDENTE', pagamentoId: null }]
})
globalThis.prisma = banco

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

describe('aprovação do profissional e dados mínimos do paciente (22/12)', () => {
  let servidor, novo
  const pedir = async (metodo, caminho, quem, corpo) => {
    const res = await fetch(`${servidor.url}/api${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(quem && { Authorization: `Bearer ${jwt.sign({ id: quem }, process.env.JWT_SECRET)}` }) },
      body: corpo && JSON.stringify(corpo)
    })
    return { status: res.status, corpo: await res.json().catch(() => null) }
  }
  const publicos = async () => (await pedir('GET', '/profissionais')).corpo.profissionais.map(p => p.crp)

  before(async () => { servidor = await subirApp(app) })
  after(async () => { await servidor.fechar(); await encerrarConexoes() })

  const conta = extra => ({ nome: 'CRP Inventado', email: 'novo@admin.test', cpf: '123.456.789-00', senha: 'senha-ficticia', perfil: 'PROFISSIONAL', crp: '99/99999', especialidade: 'TCC', ...extra })

  test('o Cadastro não cria administrador', async () => {
    assert.equal((await pedir('POST', '/auth/cadastro', null, conta({ perfil: 'ADMIN' }))).status, 422)
  })

  test('profissional novo nasce em análise, e não dá para se aprovar pelo pedido', async () => {
    const res = await pedir('POST', '/auth/cadastro', null, conta({ ativo: true, situacao: 'APROVADO' }))
    assert.equal(res.status, 201)
    novo = banco._dados.profissionais.find(p => p.crp === '99/99999')
    assert.equal(novo.ativo, false)
    assert.equal(novo.situacao, 'EM_ANALISE')
    assert.deepEqual(await publicos(), ['06/1'])

    const patch = await pedir('PATCH', '/profissionais/me', novo.usuarioId, { situacao: 'APROVADO', ativo: true, bio: 'x' })
    assert.equal(patch.status, 200)
    assert.equal(patch.corpo.perfil.situacao, 'EM_ANALISE')
    assert.equal(novo.ativo, false)
  })

  test('só o administrador lista e avalia: sem login 401, outros perfis 403', async () => {
    for (const [quem, status] of [[null, 401], ['u-pac', 403], ['u-pro', 403], [novo.usuarioId, 403]]) {
      assert.equal((await pedir('GET', '/admin/profissionais', quem)).status, status)
      assert.equal((await pedir('PATCH', `/admin/profissionais/${novo.id}`, quem, { situacao: 'APROVADO' })).status, status)
    }
    assert.equal(novo.ativo, false)
  })

  test('aprovar põe na lista pública e guarda quem aprovou; recusar tira', async () => {
    const res = await pedir('PATCH', `/admin/profissionais/${novo.id}`, 'u-adm', { situacao: 'APROVADO' })
    assert.equal(res.status, 200)
    assert.deepEqual((await publicos()).sort(), ['06/1', '99/99999'])
    assert.equal(novo.avaliadoPor, 'u-adm')
    assert.ok(novo.avaliadoEm instanceof Date)
    await pedir('PATCH', `/admin/profissionais/${novo.id}`, 'u-adm', { situacao: 'RECUSADO' })
    assert.deepEqual(await publicos(), ['06/1'])
  })

  test('entrada inválida: 422; cadastro que não existe: 404', async () => {
    assert.equal((await pedir('PATCH', `/admin/profissionais/${novo.id}`, 'u-adm', { situacao: 'EM_ANALISE' })).status, 422)
    assert.equal((await pedir('PATCH', `/admin/profissionais/${novo.id}`, 'u-adm', { situacao: ['APROVADO'] })).status, 422)
    assert.equal((await pedir('PATCH', '/admin/profissionais/abc', 'u-adm', { situacao: 'APROVADO' })).status, 422)
    assert.equal((await pedir('PATCH', `/admin/profissionais/${randomUUID()}`, 'u-adm', { situacao: 'APROVADO' })).status, 404)
  })

  test('o administrador não vê consultas, financeiro, pacientes nem prontuário', async () => {
    for (const rota of ['/agendamentos', '/financeiro/resumo?ano=2026', '/pacientes/me', '/pagamentos', '/profissionais/me', '/prontuarios/paciente/' + randomUUID()])
      assert.equal((await pedir('GET', rota, 'u-adm')).status, 403, rota)
  })

  test('nas consultas, do paciente vai só o nome (e o plano, para o profissional)', async () => {
    const doPro = (await pedir('GET', '/agendamentos', 'u-pro')).corpo.agendamentos[0].paciente
    assert.deepEqual(doPro, { id: 'pac-1', planoSaude: 'Plano Fictício', usuario: { nome: 'Paciente' } })
    const doPac = (await pedir('GET', '/agendamentos', 'u-pac')).corpo.agendamentos[0].paciente
    assert.deepEqual(doPac, { id: 'pac-1', usuario: { nome: 'Paciente' } })
  })
})
