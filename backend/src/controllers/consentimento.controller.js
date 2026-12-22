// backend/src/controllers/consentimento.controller.js
// O paciente lê o termo do prontuário, aceita e revoga (22/12). Sempre sobre o próprio cadastro: o
// paciente sai da sessão, nunca do pedido. A tabela só aceita inserir e preencher revogado_em (gatilhos).
const { prisma } = require('../prisma/client')
const { TERMO, FINALIDADE, BASE_LEGAL } = require('../utils/termo')

const NAO_ENCONTRADO = { error: 'Cadastro não encontrado.' }
const CAMPOS = { versaoTermo: true, aceitoEm: true, revogadoEm: true }

const pacienteDaSessao = req =>
  prisma.paciente.findUnique({ where: { usuarioId: req.user.id }, select: { id: true } })

const maisRecente = (cliente, pacienteId) =>
  cliente.consentimento.findFirst({ where: { pacienteId }, orderBy: { aceitoEm: 'desc' }, select: CAMPOS })

const resposta = ultimo => ({ valido: Boolean(ultimo && !ultimo.revogadoEm), ultimo, termo: TERMO })

// GET /api/pacientes/me/consentimento
async function lerConsentimento(req, res, next) {
  try {
    const paciente = await pacienteDaSessao(req)
    if (!paciente) return res.status(404).json(NAO_ENCONTRADO)
    res.json(resposta(await maisRecente(prisma, paciente.id)))
  } catch (err) { next(err) }
}

// POST /api/pacientes/me/consentimento { versaoTermo }
// A versão que a pessoa leu vai no pedido: se o termo mudou com a tela aberta, ela precisa ler o novo.
async function aceitar(req, res, next) {
  try {
    const paciente = await pacienteDaSessao(req)
    if (!paciente) return res.status(404).json(NAO_ENCONTRADO)
    if (req.body.versaoTermo !== TERMO.versao) {
      return res.status(409).json({ error: 'O termo mudou. Leia a versão nova antes de aceitar.' })
    }
    const ultimo = await prisma.$transaction(async tx => {
      // Trava o paciente: dois toques no botão não viram dois aceites
      await tx.$queryRaw`SELECT id FROM pacientes WHERE id = ${paciente.id} FOR UPDATE`
      const atual = await maisRecente(tx, paciente.id)
      if (atual && !atual.revogadoEm) return atual
      return tx.consentimento.create({
        data: { pacienteId: paciente.id, versaoTermo: TERMO.versao, finalidade: FINALIDADE, baseLegal: BASE_LEGAL, aceitoEm: new Date(), ip: req.ip },
        select: CAMPOS
      })
    })
    res.status(201).json(resposta(ultimo))
  } catch (err) { next(err) }
}

// POST /api/pacientes/me/consentimento/revogar
async function revogar(req, res, next) {
  try {
    const paciente = await pacienteDaSessao(req)
    if (!paciente) return res.status(404).json(NAO_ENCONTRADO)
    await prisma.consentimento.updateMany({
      where: { pacienteId: paciente.id, revogadoEm: null },
      data: { revogadoEm: new Date() }
    })
    res.json(resposta(await maisRecente(prisma, paciente.id)))
  } catch (err) { next(err) }
}

module.exports = { lerConsentimento, aceitar, revogar }
