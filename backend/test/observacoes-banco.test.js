// backend/test/observacoes-banco.test.js
// Observações práticas no banco de verdade (só roda em banco "_test"), Dia 30.
// Confere o que o banco falso só imita: a migration 20261219160000_observacoes_cifradas (a tabela nova
// e a coluna de texto aberto fora de agendamentos), o bloco cifrado gravado em BYTEA pelo upsert do
// Prisma de verdade, e a leitura de volta.
//
// Dados fictícios (e-mails @observacoes-banco.test), apagados no fim.

const { exigirBancoDeTeste, subirApp, encerrarConexoes } = require('./helpers/ambiente')
exigirBancoDeTeste() // antes de qualquer consulta: o arquivo só roda em banco "_test"

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'
const { randomBytes, randomUUID } = require('node:crypto')
process.env.PRONTUARIO_KEY ||= randomBytes(32).toString('base64') // chave fictícia, se o ambiente não tiver

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { prisma } = require('../src/prisma/client')

const DOMINIO = '@observacoes-banco.test'
const ids = { usuarios: [], agendamentoId: null, profissionalId: null }
const TEXTO = 'Trazer o encaminhamento do clínico geral (texto fictício).'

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

describe('observações práticas no banco de verdade (Dia 30)', () => {
  let servidor, tokenProfissional

  const salvar = texto => fetch(`${servidor.url}/api/agendamentos/${ids.agendamentoId}/observacoes`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenProfissional}` },
    body: JSON.stringify({ texto })
  })
  const ler = () => fetch(`${servidor.url}/api/agendamentos/${ids.agendamentoId}/observacoes`, {
    headers: { Authorization: `Bearer ${tokenProfissional}` }
  })

  before(async () => {
    const pro = await criarUsuario('PROFISSIONAL', {
      profissional: { create: { crp: `TESTE-${randomUUID()}`, especialidade: 'TCC', valorSessao: 160 } }
    })
    const pac = await criarUsuario('PACIENTE', { paciente: { create: {} } })
    ids.profissionalId = pro.profissional.id
    const consulta = await prisma.agendamento.create({
      data: {
        pacienteId: pac.paciente.id, profissionalId: pro.profissional.id, dataHora: new Date(Date.now() + 5 * 864e5),
        duracaoMin: 50, valor: 160, tipoSessao: 'ACOMPANHAMENTO', status: 'PENDENTE'
      }
    })
    ids.agendamentoId = consulta.id
    tokenProfissional = jwt.sign({ id: pro.id }, process.env.JWT_SECRET)
    servidor = await subirApp(app)
  })

  after(async () => {
    try {
      await prisma.observacaoConsulta.deleteMany({ where: { agendamentoId: ids.agendamentoId } })
      await prisma.agendamento.deleteMany({ where: { profissionalId: ids.profissionalId } })
      await prisma.usuario.deleteMany({ where: { id: { in: ids.usuarios } } })
    } finally {
      await servidor.fechar()
      await encerrarConexoes()
    }
  })

  test('a migration tirou a coluna de texto aberto e criou a tabela cifrada', async () => {
    // column_name é do tipo "name" do PostgreSQL: o ::text deixa o Prisma ler a coluna
    const colunas = await prisma.$queryRaw`
      SELECT column_name::text AS coluna FROM information_schema.columns
      WHERE table_name = ${'agendamentos'} AND column_name = ${'observacoes'}`
    assert.equal(colunas.length, 0)
    const tabela = await prisma.$queryRaw`
      SELECT column_name::text AS coluna FROM information_schema.columns
      WHERE table_name = ${'observacoes_consulta'} ORDER BY column_name`
    assert.deepEqual(tabela.map(c => c.coluna),
      ['agendamento_id', 'atualizado_em', 'auth_tag', 'chave_id', 'conteudo_cifrado', 'id', 'iv'])
  })

  test('grava pela rota: no banco, só o bloco cifrado; de volta, o texto', async () => {
    assert.equal((await salvar(TEXTO)).status, 200)
    const registro = await prisma.observacaoConsulta.findUnique({ where: { agendamentoId: ids.agendamentoId } })
    const bloco = Buffer.from(registro.conteudoCifrado)
    assert.equal(bloco.includes(Buffer.from('encaminhamento')), false, 'texto aberto no banco')
    assert.equal(Buffer.from(registro.iv).length, 12)
    assert.equal(Buffer.from(registro.authTag).length, 16)
    const res = await ler()
    assert.equal((await res.json()).observacao.texto, TEXTO)
  })

  test('gravar de novo troca o bloco (upsert), e texto em branco apaga', async () => {
    assert.equal((await salvar('Pediu recibo (texto fictício).')).status, 200)
    assert.equal(await prisma.observacaoConsulta.count({ where: { agendamentoId: ids.agendamentoId } }), 1)
    assert.equal((await (await ler()).json()).observacao.texto, 'Pediu recibo (texto fictício).')
    assert.equal((await salvar('')).status, 200)
    assert.equal(await prisma.observacaoConsulta.count({ where: { agendamentoId: ids.agendamentoId } }), 0)
  })
})
