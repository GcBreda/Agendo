// backend/src/controllers/admin.controller.js
// Administrador (22/12): confere o CRP no site do conselho e aprova ou recusa o cadastro do profissional.
// Ele não vê pacientes, consultas nem prontuário: nenhuma rota dessas aceita o perfil ADMIN.
const { prisma } = require('../prisma/client')

// O que ajuda a conferir o registro e a falar com a pessoa. CPF e telefone não vão (necessidade).
const CADASTRO = {
  id: true, crp: true, especialidade: true, situacao: true, criadoEm: true, avaliadoEm: true,
  usuario: { select: { nome: true, email: true } }
}

// GET /api/admin/profissionais
async function listarProfissionais(req, res, next) {
  try {
    const profissionais = await prisma.profissional.findMany({ select: CADASTRO, orderBy: { criadoEm: 'desc' } })
    res.json({ profissionais })
  } catch (err) { next(err) }
}

// PATCH /api/admin/profissionais/:id { situacao: 'APROVADO' | 'RECUSADO' }
// Recusar serve também para suspender quem já estava aprovado: sai do Agendar e perde o prontuário,
// e as consultas já marcadas continuam.
async function avaliarProfissional(req, res, next) {
  try {
    const { situacao } = req.body // a rota já conferiu
    const profissional = await prisma.profissional.update({
      where: { id: req.params.id },
      data: { situacao, ativo: situacao === 'APROVADO', avaliadoEm: new Date(), avaliadoPor: req.user.id },
      select: CADASTRO
    })
    res.json({ profissional })
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Cadastro não encontrado.' })
    next(err)
  }
}

module.exports = { listarProfissionais, avaliarProfissional }
