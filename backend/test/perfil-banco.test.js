// backend/test/perfil-banco.test.js
// Perfil do profissional no banco de verdade (só roda em banco "_test"), Dia 27.
// Confere o que o banco falso dos outros testes só imita:
// - a migration 20261219140000_perfil_do_profissional (o tipo da forma de atendimento e as colunas
//   do endereço) aplicada;
// - o update aninhado, que grava o telefone em usuarios na mesma transação do resto;
// - que o Prisma de verdade não mexe no campo que vem undefined e grava null no que vem apagado.
//
// Dados fictícios (e-mails @perfil-banco.test), apagados no fim.

const { exigirBancoDeTeste, subirApp, encerrarConexoes } = require('./helpers/ambiente')
exigirBancoDeTeste() // antes de qualquer consulta: o arquivo só roda em banco "_test"

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { prisma } = require('../src/prisma/client')

const DOMINIO = '@perfil-banco.test'
const ids = { usuarios: [], profissionalId: null }

describe('perfil do profissional no banco de verdade (Dia 27)', () => {
  let servidor, tokenProfissional

  const salvar = corpo => fetch(`${servidor.url}/api/profissionais/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenProfissional}` },
    body: JSON.stringify(corpo)
  })
  const noBanco = () => prisma.profissional.findUnique({
    where: { id: ids.profissionalId },
    include: { usuario: { select: { telefone: true } } }
  })

  before(async () => {
    const sufixo = randomUUID()
    const usuario = await prisma.usuario.create({
      data: {
        nome: 'Profissional Fictícia', email: `pro-${sufixo}${DOMINIO}`, senhaHash: 'nao-e-um-hash',
        cpf: `TESTE-${sufixo}`, perfil: 'PROFISSIONAL', telefone: '(15) 3000-0000',
        profissional: { create: { crp: `TESTE-${sufixo}`, especialidade: 'TCC', valorSessao: 180, bio: 'Antes' } }
      },
      include: { profissional: true }
    })
    ids.usuarios.push(usuario.id)
    ids.profissionalId = usuario.profissional.id
    tokenProfissional = jwt.sign({ id: usuario.id }, process.env.JWT_SECRET)
    servidor = await subirApp(app)
  })

  after(async () => {
    try {
      // O profissional sai junto com o usuário (onDelete: Cascade)
      await prisma.usuario.deleteMany({ where: { id: { in: ids.usuarios } } })
    } finally {
      await servidor.fechar()
      await encerrarConexoes()
    }
  })

  test('salva o perfil pela rota: o telefone vai para usuarios, e o resto para profissionais', async () => {
    const res = await salvar({
      telefone: '(15) 99999-0000', bio: 'Atendo adultos.', valorSessao: '200.5', modalidade: 'PRESENCIAL',
      enderecoRua: 'Avenida Fictícia', enderecoNumero: '100', enderecoComplemento: 'Sala 2',
      enderecoBairro: 'Jardim Fictício', enderecoCidade: 'Cidade Fictícia', enderecoUf: 'sp', enderecoCep: '18000000'
    })
    assert.equal(res.status, 200)
    const p = await noBanco()
    assert.equal(p.usuario.telefone, '(15) 99999-0000')
    assert.equal(p.bio, 'Atendo adultos.')
    assert.equal(Number(p.valorSessao), 200.5)
    assert.deepEqual(
      [p.modalidade, p.enderecoRua, p.enderecoNumero, p.enderecoComplemento, p.enderecoBairro, p.enderecoCidade, p.enderecoUf, p.enderecoCep],
      ['PRESENCIAL', 'Avenida Fictícia', '100', 'Sala 2', 'Jardim Fictício', 'Cidade Fictícia', 'SP', '18000-000']
    )
    assert.equal(Number((await res.json()).perfil.valorSessao), 200.5)
  })

  test('campo que não vem não muda, e "" apaga, no Prisma de verdade', async () => {
    assert.equal((await salvar({ bio: '' })).status, 200)
    const p = await noBanco()
    assert.equal(p.bio, null)
    assert.equal(p.usuario.telefone, '(15) 99999-0000')
    assert.equal(p.enderecoCidade, 'Cidade Fictícia')
    assert.equal(Number(p.valorSessao), 200.5)
  })

  test('on-line apaga o endereço no banco', async () => {
    assert.equal((await salvar({ modalidade: 'ONLINE' })).status, 200)
    const p = await noBanco()
    assert.equal(p.modalidade, 'ONLINE')
    assert.deepEqual(
      [p.enderecoRua, p.enderecoNumero, p.enderecoComplemento, p.enderecoBairro, p.enderecoCidade, p.enderecoUf, p.enderecoCep],
      [null, null, null, null, null, null, null]
    )
  })

  test('o update aninhado é uma transação: se uma parte falha no banco, nada é gravado', async () => {
    // Um valor que estoura o Decimal(10, 2) só falha dentro do PostgreSQL, no meio da gravação.
    // A rota nunca deixa esse valor passar; aqui ele serve para provar que o telefone volta atrás.
    await assert.rejects(prisma.profissional.update({
      where: { id: ids.profissionalId },
      data: { valorSessao: '123456789012.00', usuario: { update: { telefone: '(15) 0000-0000' } } }
    }))
    const p = await noBanco()
    assert.equal(p.usuario.telefone, '(15) 99999-0000')
    assert.equal(Number(p.valorSessao), 200.5)
  })
})
