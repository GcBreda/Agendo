// backend/test/prontuario-banco.test.js
// Prontuário, vínculo e consentimento no PostgreSQL de verdade (só roda em banco "_test"), 22/12.
// Definição de pronto do CLAUDE.md: profissional A não acessa paciente do profissional B, e paciente sem
// consentimento não é lido. Confere também a cifra no banco, as versões e o registro de cada acesso.
//
// Dados fictícios (@prontuario-banco.test), apagados no fim. Os gatilhos recusam apagar o histórico, então
// a limpeza os desliga dentro de uma transação, só para as linhas deste teste e só no banco "_test".

const { exigirBancoDeTeste, subirApp, encerrarConexoes } = require('./helpers/ambiente')
exigirBancoDeTeste()

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'
const { randomBytes, randomUUID } = require('node:crypto')
process.env.PRONTUARIO_KEY ||= randomBytes(32).toString('base64')

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { prisma } = require('../src/prisma/client')
const { TERMO } = require('../src/utils/termo')

const SEGREDO = 'Relato clínico inventado para o teste'
const HORA = 36e5

describe('prontuário: vínculo, consentimento, cifra, versões e registro de acesso (22/12)', () => {
  let servidor, proA, proB, pac, outroPac, consulta, futura, pront
  const usuarios = []

  async function criarPessoa(perfil, extra) {
    const s = randomUUID()
    const u = await prisma.usuario.create({
      data: { nome: `Pessoa ${perfil}`, email: `${s}@prontuario-banco.test`, senhaHash: 'nao-e-um-hash', cpf: `TESTE-${s}`, perfil, ...extra },
      include: { paciente: true, profissional: true }
    })
    usuarios.push(u.id)
    return u
  }
  const profissional = (ativo = true) => criarPessoa('PROFISSIONAL', {
    profissional: { create: { crp: `T-${randomUUID()}`, especialidade: 'TCC', valorSessao: 100, ativo, situacao: ativo ? 'APROVADO' : 'EM_ANALISE' } }
  })
  const marcar = (horas, pro = proA, quem = pac) => prisma.agendamento.create({
    data: { pacienteId: quem.paciente.id, profissionalId: pro.profissional.id, dataHora: new Date(Date.now() + horas * HORA), valor: 100, tipoSessao: 'TCC' }
  })
  async function pedir(metodo, caminho, quem, corpo) {
    const res = await fetch(`${servidor.url}/api${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(quem && { Authorization: `Bearer ${jwt.sign({ id: quem.id }, process.env.JWT_SECRET)}` }) },
      body: corpo && JSON.stringify(corpo)
    })
    return { status: res.status, corpo: await res.json().catch(() => null), cache: res.headers.get('cache-control') }
  }
  const lista = (quem, p = pac) => pedir('GET', `/prontuarios/paciente/${p.paciente.id}`, quem)
  const logs = () => prisma.logAcessoProntuario.findMany({ where: { usuarioId: { in: usuarios } }, orderBy: { ocorridoEm: 'asc' } })
  // Roda a ação e devolve só os registros novos, como "ACAO:MOTIVO"
  async function comLogs(acao) {
    const antes = new Set((await logs()).map(l => l.id))
    const res = await acao()
    const novos = (await logs()).filter(l => !antes.has(l.id))
    return { ...res, logs: novos.map(l => l.acao + (l.motivo ? `:${l.motivo}` : '')), linhas: novos }
  }
  const anotar = (quem, extra) => pedir('POST', '/prontuarios', quem, { agendamentoId: consulta.id, anotacoes: SEGREDO, cid: 'F41.1', lembretes: '', ...extra })

  before(async () => {
    servidor = await subirApp(app)
    proA = await profissional(); proB = await profissional()
    pac = await criarPessoa('PACIENTE', { paciente: { create: {} } })
    outroPac = await criarPessoa('PACIENTE', { paciente: { create: {} } })
    consulta = await marcar(-2)
    futura = await marcar(48)
  })

  after(async () => {
    const pros = [proA, proB].map(p => p.profissional.id)
    const pacs = [pac, outroPac].map(p => p.paciente.id)
    const travadas = ['prontuario_versoes', 'prontuarios', 'consentimentos', 'logs_acesso_prontuario']
    try {
      await prisma.$transaction(async tx => {
        for (const t of travadas) await tx.$executeRawUnsafe(`ALTER TABLE "${t}" DISABLE TRIGGER USER`) // nomes fixos, acima
        await tx.prontuarioVersao.deleteMany({ where: { autorId: { in: pros } } })
        await tx.prontuario.deleteMany({ where: { profissionalId: { in: pros } } })
        await tx.consentimento.deleteMany({ where: { pacienteId: { in: pacs } } })
        await tx.logAcessoProntuario.deleteMany({ where: { usuarioId: { in: usuarios } } })
        await tx.vinculo.deleteMany({ where: { profissionalId: { in: pros } } })
        await tx.agendamento.deleteMany({ where: { profissionalId: { in: pros } } })
        await tx.usuario.deleteMany({ where: { id: { in: usuarios } } })
        for (const t of travadas) await tx.$executeRawUnsafe(`ALTER TABLE "${t}" ENABLE TRIGGER USER`)
      })
    } finally {
      await servidor.fechar()
      await encerrarConexoes()
    }
  })

  test('sem login, 401; paciente, 403 com registro', async () => {
    assert.equal((await lista(null)).status, 401)
    const res = await comLogs(() => lista(pac))
    assert.equal(res.status, 403)
    assert.deepEqual(res.logs, ['NEGADO:PERFIL_NAO_PERMITIDO'])
    assert.ok(res.linhas[0].ip)
  })

  test('marcar consulta não cria vínculo: 403, sem dizer o motivo', async () => {
    const res = await comLogs(() => lista(proA))
    assert.equal(res.status, 403)
    assert.equal(res.corpo.codigo, undefined)
    assert.deepEqual(res.logs, ['NEGADO:SEM_VINCULO'])
  })

  test('confirmar: só o profissional da consulta, só a pendente e antes do horário; cria um vínculo só', async () => {
    const confirmar = (quem, c) => pedir('PATCH', `/agendamentos/${c.id}/confirmar`, quem)
    assert.equal((await confirmar(proB, futura)).status, 403)
    assert.equal((await confirmar(pac, futura)).status, 403)
    assert.equal((await confirmar(proA, consulta)).status, 400) // já começou
    const respostas = await Promise.all([1, 2, 3, 4].map(() => confirmar(proA, futura)))
    assert.deepEqual(respostas.map(r => r.status).sort(), [200, 400, 400, 400])
    assert.equal(await prisma.vinculo.count({ where: { profissionalId: proA.profissional.id } }), 1)
    assert.equal((await pedir('PATCH', `/agendamentos/${consulta.id}/realizar`, proA)).status, 200)
    assert.equal(await prisma.vinculo.count({ where: { profissionalId: proA.profissional.id } }), 1)
  })

  test('o banco recusa um segundo vínculo em aberto para o mesmo par', async () => {
    await assert.rejects(prisma.vinculo.create({ data: { profissionalId: proA.profissional.id, pacienteId: pac.paciente.id } }), { code: 'P2002' })
  })

  test('com vínculo e sem consentimento: não lê nem escreve, e o profissional fica sabendo por quê', async () => {
    for (const acao of [() => lista(proA), () => anotar(proA)]) {
      const res = await comLogs(acao)
      assert.equal(res.status, 403)
      assert.equal(res.corpo.codigo, 'SEM_CONSENTIMENTO')
      assert.deepEqual(res.logs, ['NEGADO:SEM_CONSENTIMENTO'])
    }
    assert.equal(await prisma.prontuario.count({ where: { profissionalId: proA.profissional.id } }), 0)
  })

  test('consentimento: só o paciente, só a versão atual, um aceite por vez, com IP e base legal do servidor', async () => {
    const aceitar = (quem, versaoTermo, extra) => pedir('POST', '/pacientes/me/consentimento', quem, { versaoTermo, ...extra })
    assert.equal((await pedir('GET', '/pacientes/me/consentimento', pac)).corpo.valido, false)
    assert.equal((await aceitar(proA, TERMO.versao)).status, 403)
    assert.equal((await aceitar(pac, 'antiga')).status, 409)
    assert.equal((await aceitar(pac, { not: '' })).status, 422)
    const res = await Promise.all([1, 2, 3].map(() => aceitar(pac, TERMO.versao, { pacienteId: outroPac.paciente.id, baseLegal: 'TUTELA_SAUDE', ip: '1.1.1.1' })))
    assert.ok(res.every(r => r.status === 201 && r.corpo.valido))
    const gravados = await prisma.consentimento.findMany({ where: { pacienteId: { in: [pac.paciente.id, outroPac.paciente.id] } } })
    assert.equal(gravados.length, 1)
    assert.equal(gravados[0].pacienteId, pac.paciente.id)
    assert.equal(gravados[0].baseLegal, 'CONSENTIMENTO')
    assert.notEqual(gravados[0].ip, '1.1.1.1')
  })

  test('cria, e no banco só há bytes cifrados', async () => {
    const res = await comLogs(() => anotar(proA))
    assert.equal(res.status, 201)
    assert.equal(res.cache, 'no-store')
    assert.deepEqual(res.logs, ['CRIACAO'])
    pront = res.corpo.prontuario
    const [versao] = await prisma.prontuarioVersao.findMany({ where: { prontuarioId: pront.id } })
    assert.equal(Buffer.from(versao.conteudoCifrado).includes(Buffer.from('Relato')), false)
    assert.equal(JSON.stringify(res.linhas).includes('Relato'), false)
  })

  test('uma anotação por sessão (409), e só em sessão realizada (400)', async () => {
    assert.equal((await anotar(proA)).status, 409)
    assert.equal((await anotar(proA, { agendamentoId: futura.id })).status, 400)
  })

  test('lê o que escreveu, com um registro por prontuário aberto', async () => {
    const res = await comLogs(() => lista(proA))
    assert.equal(res.status, 200)
    const { anotacoes, cid, lembretes, versaoAtual } = res.corpo.prontuarios[0]
    assert.deepEqual({ anotacoes, cid, lembretes, versaoAtual }, { anotacoes: SEGREDO, cid: 'F41.1', lembretes: null, versaoAtual: 1 })
    assert.deepEqual(res.logs, ['LEITURA'])
    assert.equal(res.linhas[0].prontuarioId, pront.id)
  })

  test('profissional B não lê, não edita, não vê o histórico nem anota na consulta do A', async () => {
    const conteudo = { anotacoes: 'x', versaoAtual: 1 }
    for (const acao of [() => lista(proB), () => pedir('GET', `/prontuarios/${pront.id}/versoes`, proB), () => pedir('PUT', `/prontuarios/${pront.id}`, proB, conteudo), () => anotar(proB)]) {
      const res = await comLogs(acao)
      assert.equal(res.status, 403)
      assert.deepEqual(res.logs, ['NEGADO:SEM_VINCULO'])
      assert.equal(JSON.stringify(res.corpo).includes('Relato'), false)
    }
  })

  test('mesmo com vínculo próprio com o paciente, B não vê o que o A escreveu', async () => {
    const consultaB = await marcar(-5, proB)
    assert.equal((await pedir('PATCH', `/agendamentos/${consultaB.id}/realizar`, proB)).status, 200)
    const res = await lista(proB)
    assert.equal(res.status, 200)
    assert.deepEqual(res.corpo.prontuarios, [])
    assert.equal((await pedir('GET', `/prontuarios/${pront.id}/versoes`, proB)).status, 403)
    assert.equal((await pedir('PUT', `/prontuarios/${pront.id}`, proB, { anotacoes: 'x', versaoAtual: 1 })).status, 403)
    assert.equal((await anotar(proB)).status, 403)
  })

  test('editar cria a versão 2 e guarda a 1; duas edições juntas: uma vale, a outra recebe 409', async () => {
    const editar = (texto, versaoAtual) => pedir('PUT', `/prontuarios/${pront.id}`, proA, { anotacoes: texto, versaoAtual })
    const res = await comLogs(() => editar('Segunda versão', 1))
    assert.equal(res.status, 200)
    assert.equal(res.corpo.prontuario.versaoAtual, 2)
    assert.deepEqual(res.logs, ['EDICAO'])
    const juntas = await Promise.all([editar('aba 1', 2), editar('aba 2', 2)])
    assert.deepEqual(juntas.map(r => r.status).sort(), [200, 409])

    const hist = await comLogs(() => pedir('GET', `/prontuarios/${pront.id}/versoes`, proA))
    assert.deepEqual(hist.corpo.versoes.map(v => v.numero), [3, 2, 1])
    assert.equal(hist.corpo.versoes[2].anotacoes, SEGREDO)
    assert.equal(hist.logs.length, 3)
  })

  test('pedido malformado: 422 com registro, sem repetir o texto enviado', async () => {
    for (const [metodo, caminho, corpo] of [
      ['GET', '/prontuarios/paciente/abc'], ['POST', '/prontuarios', { agendamentoId: { not: '' }, anotacoes: 'segredo' }],
      ['POST', '/prontuarios', { agendamentoId: consulta.id, anotacoes: ['segredo'] }], ['POST', '/prontuarios', { agendamentoId: consulta.id, anotacoes: '   ' }],
      ['PUT', `/prontuarios/${pront.id}`, { anotacoes: 'segredo', versaoAtual: '3' }], ['PUT', `/prontuarios/${pront.id}`, { anotacoes: 'segredo'.repeat(3000), versaoAtual: 3 }]
    ]) {
      const res = await comLogs(() => pedir(metodo, caminho, proA, corpo))
      assert.equal(res.status, 422, `${metodo} ${caminho}`)
      assert.deepEqual(res.logs, ['NEGADO:ENTRADA_INVALIDA'])
      assert.equal(JSON.stringify(res.corpo).includes('segredo'), false)
    }
  })

  test('id que não existe responde igual a "sem vínculo"', async () => {
    const res = await comLogs(() => pedir('GET', `/prontuarios/${randomUUID()}/versoes`, proA))
    const semVinculo = await lista(proA, outroPac)
    assert.equal(res.status, 403)
    assert.deepEqual(res.corpo, semVinculo.corpo)
    assert.deepEqual(res.logs, ['NEGADO:NAO_ENCONTRADO'])
  })

  test('sem a chave, 503; sem conseguir registrar o acesso, nada é entregue', async () => {
    const chave = process.env.PRONTUARIO_KEY
    try {
      delete process.env.PRONTUARIO_KEY
      assert.equal((await lista(proA)).status, 503)
      assert.equal((await anotar(proA)).status, 503)
    } finally { process.env.PRONTUARIO_KEY = chave }

    // O registro falha de verdade: uma restrição provisória recusa a linha. CHECK não aceita parâmetro,
    // e o id é um UUID criado por este teste.
    await prisma.$executeRawUnsafe(`ALTER TABLE logs_acesso_prontuario ADD CONSTRAINT teste_log_fora CHECK (usuario_id <> '${proA.id}') NOT VALID`)
    try {
      const res = await lista(proA)
      assert.equal(res.status, 500)
      assert.equal(JSON.stringify(res.corpo).includes('versão'), false)
      const antes = await prisma.prontuarioVersao.count({ where: { prontuarioId: pront.id } })
      assert.equal((await pedir('PUT', `/prontuarios/${pront.id}`, proA, { anotacoes: 'não pode ficar', versaoAtual: 3 })).status, 500)
      assert.equal(await prisma.prontuarioVersao.count({ where: { prontuarioId: pront.id } }), antes)
    } finally {
      await prisma.$executeRaw`ALTER TABLE logs_acesso_prontuario DROP CONSTRAINT teste_log_fora`
    }
  })

  test('profissional suspenso perde o acesso; aprovado de novo, volta', async () => {
    const mudar = ativo => prisma.profissional.update({ where: { id: proA.profissional.id }, data: { ativo } })
    await mudar(false)
    const res = await comLogs(() => lista(proA))
    await mudar(true)
    assert.equal(res.status, 403)
    assert.deepEqual(res.logs, ['NEGADO:PROFISSIONAL_NAO_APROVADO'])
    assert.equal((await lista(proA)).status, 200)
  })

  test('revogar fecha na hora e não apaga nada; aceitar de novo cria outro registro', async () => {
    const res = await pedir('POST', '/pacientes/me/consentimento/revogar', pac)
    assert.equal(res.corpo.valido, false)
    assert.ok(res.corpo.ultimo.revogadoEm)
    for (const acao of [() => lista(proA), () => pedir('GET', `/prontuarios/${pront.id}/versoes`, proA), () => pedir('PUT', `/prontuarios/${pront.id}`, proA, { anotacoes: 'x', versaoAtual: 3 })])
      assert.equal((await acao()).corpo.codigo, 'SEM_CONSENTIMENTO')
    assert.equal(await prisma.prontuarioVersao.count({ where: { prontuarioId: pront.id } }), 3)
    assert.equal((await pedir('POST', '/pacientes/me/consentimento', pac, { versaoTermo: TERMO.versao })).corpo.valido, true)
    assert.equal(await prisma.consentimento.count({ where: { pacienteId: pac.paciente.id } }), 2)
    assert.equal((await lista(proA)).status, 200)
  })

  test('bloco copiado de outro prontuário não abre, e o resto da lista continua', async () => {
    const outra = await marcar(-30)
    await pedir('PATCH', `/agendamentos/${outra.id}/realizar`, proA)
    const novo = (await anotar(proA, { agendamentoId: outra.id })).corpo.prontuario
    const de = await prisma.prontuarioVersao.findFirst({ where: { prontuarioId: pront.id, numero: 1 } })
    await prisma.$transaction(async tx => {
      await tx.$executeRaw`ALTER TABLE prontuario_versoes DISABLE TRIGGER USER`
      await tx.prontuarioVersao.updateMany({ where: { prontuarioId: novo.id }, data: { conteudoCifrado: de.conteudoCifrado, iv: de.iv, authTag: de.authTag } })
      await tx.$executeRaw`ALTER TABLE prontuario_versoes ENABLE TRIGGER USER`
    })
    const res = await comLogs(() => lista(proA))
    assert.equal(res.status, 200)
    assert.equal(res.corpo.prontuarios.find(p => p.id === novo.id).ilegivel, true)
    assert.ok(res.corpo.prontuarios.find(p => p.id === pront.id).anotacoes)
    assert.deepEqual(res.logs.sort(), ['LEITURA', 'NEGADO:FALHA_INTEGRIDADE'])
  })
})
