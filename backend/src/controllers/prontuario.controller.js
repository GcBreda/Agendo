// backend/src/controllers/prontuario.controller.js
// Prontuário cifrado e versionado (22/12). Regras do CLAUDE.md, todas conferidas aqui, em toda rota:
// 1. o conteúdo só vai para o banco cifrado (utils/crypto.js); sem a chave, 503 e nada é gravado;
// 2. editar cria uma versão nova, e nenhuma é sobrescrita (o banco também recusa: gatilhos);
// 3. só o profissional aprovado, com vínculo ativo e consentimento não revogado, e só o que ele escreveu;
// 4. leitura, criação, edição e acesso negado vão para logs_acesso_prontuario NA MESMA transação:
//    se o registro falhar, a transação cai e o conteúdo não é entregue nem gravado.
// Nenhum texto clínico vai para o log do servidor nem para mensagem de erro.

const { randomUUID } = require('node:crypto')
const { matchedData, validationResult } = require('express-validator')
const { prisma } = require('../prisma/client')
const { carregarChave, aadProntuario, cifrar, decifrar } = require('../utils/crypto')
const { vinculoAtivo } = require('../utils/vinculo')
const { registrar } = require('../utils/log')

const TEMPO = { timeout: 15000 } // decifrar uma lista longa pode passar dos 5 s padrão do Prisma

// ── Registro de acesso ───────────────────────────────────────
const linha = (req, acao, extra) => ({
  usuarioId: req.user.id, perfil: req.user.perfil, recurso: 'PRONTUARIO', ip: req.ip, acao, ...extra
})
const registrarAcesso = (cliente, req, acao, extra = {}) =>
  cliente.logAcessoProntuario.create({ data: linha(req, acao, extra) })

// ── Respostas de acesso negado ───────────────────────────────
// A mesma mensagem para "não existe", "é de outro" e "sem vínculo": quem tenta não descobre qual foi.
// Só quem já tem vínculo fica sabendo que falta o consentimento, para combinar com o paciente.
const SEM_ACESSO = { status: 403, corpo: { error: 'Você não tem acesso a este prontuário.' } }
const SEM_CONSENTIMENTO = {
  status: 403,
  corpo: { codigo: 'SEM_CONSENTIMENTO', error: 'O paciente ainda não aceitou o termo do prontuário, ou revogou o aceite.' }
}

async function negar(tx, req, motivo, extra) {
  await registrarAcesso(tx, req, 'NEGADO', { motivo, ...extra })
  return motivo === 'SEM_CONSENTIMENTO' ? SEM_CONSENTIMENTO : SEM_ACESSO
}

// Devolve { profissional } ou { negado: resposta }. A ordem importa: o consentimento só é olhado
// depois do vínculo, para um estranho não descobrir nada sobre o paciente.
async function conferirAcesso(tx, req, pacienteId, extra = {}) {
  const profissional = await tx.profissional.findUnique({ where: { usuarioId: req.user.id }, select: { id: true, ativo: true } })
  const alvo = { pacienteId, ...extra }
  if (!profissional || !profissional.ativo) return { negado: await negar(tx, req, 'PROFISSIONAL_NAO_APROVADO', alvo) }
  if (!(await vinculoAtivo(tx, profissional.id, pacienteId))) return { negado: await negar(tx, req, 'SEM_VINCULO', alvo) }
  const consentimento = await tx.consentimento.findFirst({ where: { pacienteId, revogadoEm: null }, select: { id: true } })
  if (!consentimento) return { negado: await negar(tx, req, 'SEM_CONSENTIMENTO', alvo) }
  return { profissional }
}

// ── Conteúdo ─────────────────────────────────────────────────
function abrir(versao) {
  try {
    const { anotacoes, cid = null, lembretes = null } = decifrar(versao, aadProntuario(versao.prontuarioId, versao.numero))
    return { anotacoes, cid, lembretes }
  } catch {
    return null
  }
}

// Decifra e registra a leitura. Um bloco que não abre (alterado ou de outro registro) não derruba os outros.
async function lerVersao(tx, req, pacienteId, versao) {
  const conteudo = versao && abrir(versao)
  const alvo = { pacienteId, prontuarioId: versao ? versao.prontuarioId : undefined }
  if (conteudo) {
    await registrarAcesso(tx, req, 'LEITURA', alvo)
    return conteudo
  }
  await registrarAcesso(tx, req, 'NEGADO', { motivo: 'FALHA_INTEGRIDADE', ...alvo })
  registrar.erro('Prontuário: falha de integridade ao decifrar uma versão.')
  return { ilegivel: true }
}

const doPedido = req => {
  const { anotacoes, cid = null, lembretes = null } = matchedData(req, { includeOptionals: true, locations: ['body'] })
  return { anotacoes, cid, lembretes }
}

function chaveOk(res) {
  try { carregarChave(); return true } catch {
    res.status(503).json({ error: 'Prontuário temporariamente indisponível.' })
    return false
  }
}

// Envelope das rotas: confere a chave, roda tudo numa transação e responde sem cache.
// A função devolve { status, corpo }; nunca responde antes de a transação (e o registro) terminar.
function rota(funcao) {
  return async (req, res, next) => {
    try {
      if (!chaveOk(res)) return
      const { status, corpo } = await prisma.$transaction(tx => funcao(tx, req), TEMPO)
      res.set('Cache-Control', 'no-store').status(status).json(corpo)
    } catch (err) {
      if (err.code === 'P2002') return res.status(409).json({ error: 'Esta sessão já tem anotação. Abra a anotação para editar.' })
      next(err)
    }
  }
}

// ── GET /api/prontuarios/paciente/:pacienteId ────────────────
const listarPorPaciente = rota(async (tx, req) => {
  const { pacienteId } = req.params
  const { profissional, negado } = await conferirAcesso(tx, req, pacienteId)
  if (negado) return negado

  const registros = await tx.prontuario.findMany({
    where: { pacienteId, profissionalId: profissional.id },
    include: { versoes: { orderBy: { numero: 'desc' }, take: 1 }, agendamento: { select: { dataHora: true, tipoSessao: true } } }
  })
  const prontuarios = []
  for (const { id, agendamentoId, versaoAtual, criadoEm, versoes, agendamento } of registros) {
    prontuarios.push({
      id, agendamentoId, versaoAtual, criadoEm, dataHora: agendamento.dataHora, tipoSessao: agendamento.tipoSessao,
      atualizadoEm: versoes[0] ? versoes[0].criadoEm : criadoEm,
      ...(await lerVersao(tx, req, pacienteId, versoes[0]))
    })
  }
  if (registros.length === 0) await registrarAcesso(tx, req, 'LEITURA', { pacienteId }) // abriu, e estava vazio
  prontuarios.sort((a, b) => b.dataHora - a.dataHora)
  return { status: 200, corpo: { prontuarios } }
})

// O prontuário do :id, se for deste profissional e o acesso estiver em dia
async function acharProntuario(tx, req) {
  const prontuario = await tx.prontuario.findUnique({ where: { id: req.params.id } })
  if (!prontuario) return { negado: await negar(tx, req, 'NAO_ENCONTRADO', { prontuarioId: req.params.id }) }
  const { id: prontuarioId, pacienteId } = prontuario
  const { profissional, negado } = await conferirAcesso(tx, req, pacienteId, { prontuarioId })
  if (negado) return { negado }
  if (prontuario.profissionalId !== profissional.id) return { negado: await negar(tx, req, 'SEM_VINCULO', { prontuarioId, pacienteId }) }
  return { prontuario, profissional }
}

// ── GET /api/prontuarios/:id/versoes ─────────────────────────
const listarVersoes = rota(async (tx, req) => {
  const { prontuario, negado } = await acharProntuario(tx, req)
  if (negado) return negado
  const registros = await tx.prontuarioVersao.findMany({ where: { prontuarioId: prontuario.id }, orderBy: { numero: 'desc' } })
  const versoes = []
  for (const v of registros) {
    versoes.push({ numero: v.numero, criadoEm: v.criadoEm, ...(await lerVersao(tx, req, prontuario.pacienteId, v)) })
  }
  return { status: 200, corpo: { versoes } }
})

// ── POST /api/prontuarios ────────────────────────────────────
const criar = rota(async (tx, req) => {
  const agendamentoId = req.body.agendamentoId // a rota já conferiu: UUID
  const consulta = await tx.agendamento.findUnique({
    where: { id: agendamentoId },
    select: { id: true, status: true, pacienteId: true, profissionalId: true }
  })
  if (!consulta) return negar(tx, req, 'NAO_ENCONTRADO')
  const { pacienteId } = consulta
  const { profissional, negado } = await conferirAcesso(tx, req, pacienteId)
  if (negado) return negado
  if (consulta.profissionalId !== profissional.id) return negar(tx, req, 'SEM_VINCULO', { pacienteId })
  if (consulta.status !== 'REALIZADO') {
    return { status: 400, corpo: { error: 'Só dá para anotar depois de registrar que o paciente compareceu.' } }
  }

  const id = randomUUID() // gerado aqui porque entra no AAD antes de gravar
  const conteudo = doPedido(req)
  await tx.prontuario.create({ data: { id, agendamentoId, pacienteId, profissionalId: profissional.id, versaoAtual: 1 } })
  await tx.prontuarioVersao.create({
    data: { prontuarioId: id, numero: 1, autorId: profissional.id, ...cifrar(conteudo, aadProntuario(id, 1)) }
  })
  await registrarAcesso(tx, req, 'CRIACAO', { pacienteId, prontuarioId: id })
  return { status: 201, corpo: { prontuario: { id, agendamentoId, versaoAtual: 1, ...conteudo } } }
})

// ── PUT /api/prontuarios/:id { versaoAtual, ... } ────────────
// versaoAtual é a que a pessoa estava lendo: se outra aba já editou, 409, e ninguém apaga o texto de ninguém
const atualizar = rota(async (tx, req) => {
  const { prontuario, profissional, negado } = await acharProntuario(tx, req)
  if (negado) return negado
  const { id, pacienteId } = prontuario
  const lida = req.body.versaoAtual // a rota já conferiu: inteiro
  const { count } = await tx.prontuario.updateMany({ where: { id, versaoAtual: lida }, data: { versaoAtual: lida + 1 } })
  if (count !== 1) {
    await registrarAcesso(tx, req, 'NEGADO', { motivo: 'VERSAO_DESATUALIZADA', pacienteId, prontuarioId: id })
    return { status: 409, corpo: { error: 'Esta anotação mudou em outra tela. Copie o seu texto, recarregue e edite de novo.' } }
  }
  const numero = lida + 1
  const conteudo = doPedido(req)
  await tx.prontuarioVersao.create({
    data: { prontuarioId: id, numero, autorId: profissional.id, ...cifrar(conteudo, aadProntuario(id, numero)) }
  })
  await registrarAcesso(tx, req, 'EDICAO', { pacienteId, prontuarioId: id })
  return { status: 200, corpo: { prontuario: { id, agendamentoId: prontuario.agendamentoId, versaoAtual: numero, ...conteudo } } }
})

// ── Antes do controller: perfil errado e pedido malformado também ficam registrados ──
async function soProfissional(req, res, next) {
  try {
    if (req.user.perfil === 'PROFISSIONAL') return next()
    await registrarAcesso(prisma, req, 'NEGADO', { motivo: 'PERFIL_NAO_PERMITIDO' })
    res.status(SEM_ACESSO.status).json(SEM_ACESSO.corpo)
  } catch (err) { next(err) }
}

async function registrarEntradaInvalida(req, res, next) {
  try {
    if (!validationResult(req).isEmpty()) await registrarAcesso(prisma, req, 'NEGADO', { motivo: 'ENTRADA_INVALIDA' })
    next() // quem responde 422 é o validate
  } catch (err) { next(err) }
}

module.exports = { listarPorPaciente, listarVersoes, criar, atualizar, soProfissional, registrarEntradaInvalida }
