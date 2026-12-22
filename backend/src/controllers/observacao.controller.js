// backend/src/controllers/observacao.controller.js
// Observações práticas da consulta (Dia 30): "trazer o encaminhamento", "sala 2", "pediu recibo".
// Decisão de segurança (19/12): só o profissional da consulta escreve e lê; o paciente e os outros
// profissionais recebem 403. O texto vai cifrado para o banco (AES-256-GCM, a mesma rotina do prontuário,
// em utils/crypto.js), com o AAD ligado à consulta. Assim, mesmo que alguém escreva ali algo clínico por
// engano, nada fica em texto aberto no banco. O conteúdo nunca vai para o log.
const { matchedData } = require('express-validator')
const { prisma } = require('../prisma/client')
const { carregarChave, aadObservacao, cifrar, decifrar } = require('../utils/crypto')
const { registrar } = require('../utils/log')

const INDISPONIVEL = { error: 'Observações temporariamente indisponíveis.' }

// Sem a chave (PRONTUARIO_KEY ausente ou inválida), a rota não funciona: nunca grava texto aberto
function chaveOk(res) {
  try {
    carregarChave()
    return true
  } catch {
    res.status(503).json(INDISPONIVEL)
    return false
  }
}

// A consulta do :id, só se for do profissional logado: 404 se não existe, 403 se é de outro profissional.
// O :id já passou pelo isUUID() da rota.
async function consultaDoProfissional(req, res) {
  const consulta = await prisma.agendamento.findUnique({
    where: { id: req.params.id },
    select: { id: true, profissional: { select: { usuarioId: true } } }
  })
  if (!consulta) {
    res.status(404).json({ error: 'Consulta não encontrada.' })
    return null
  }
  if (consulta.profissional.usuarioId !== req.user.id) {
    res.status(403).json({ error: 'Sem permissão para as observações desta consulta.' })
    return null
  }
  return consulta
}

// GET /api/agendamentos/:id/observacoes
async function lerObservacao(req, res, next) {
  try {
    if (!chaveOk(res)) return
    const consulta = await consultaDoProfissional(req, res)
    if (!consulta) return

    const registro = await prisma.observacaoConsulta.findUnique({ where: { agendamentoId: consulta.id } })
    if (!registro) return res.json({ observacao: null })

    let texto
    try {
      ({ texto } = decifrar(registro, aadObservacao(consulta.id)))
    } catch {
      // Bloco alterado, copiado de outra consulta ou chave trocada. Só o fato vai para o log.
      registrar.erro('Observações da consulta: falha de integridade ao decifrar.')
      return res.status(500).json({ error: 'Não foi possível abrir as observações.' })
    }
    res.json({ observacao: { texto, atualizadoEm: registro.atualizadoEm } })
  } catch (err) {
    next(err)
  }
}

// PUT /api/agendamentos/:id/observacoes { texto }: grava (cifrado) ou, com texto em branco, apaga
async function salvarObservacao(req, res, next) {
  try {
    if (!chaveOk(res)) return
    const consulta = await consultaDoProfissional(req, res)
    if (!consulta) return

    const { texto } = matchedData(req, { includeOptionals: true, locations: ['body'] })
    if (texto === null) {
      await prisma.observacaoConsulta.deleteMany({ where: { agendamentoId: consulta.id } })
      return res.json({ observacao: null })
    }

    // IV novo a cada gravação; o bloco antigo é substituído
    const bloco = cifrar({ texto }, aadObservacao(consulta.id))
    const registro = await prisma.observacaoConsulta.upsert({
      where: { agendamentoId: consulta.id },
      create: { agendamentoId: consulta.id, ...bloco },
      update: bloco
    })
    res.json({ observacao: { texto, atualizadoEm: registro.atualizadoEm } })
  } catch (err) {
    next(err)
  }
}

module.exports = { lerObservacao, salvarObservacao }
