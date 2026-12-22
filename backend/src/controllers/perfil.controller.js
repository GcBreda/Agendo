// backend/src/controllers/perfil.controller.js
// Perfil do próprio usuário (Dia 27): quem está logado lê e salva os próprios dados.
// - Nenhum id vem do cliente: o registro sai do req.user.id, que o authMiddleware confere no banco.
//   Assim não há como pedir o perfil de outra pessoa trocando o id (IDOR).
// - Só entram os campos que passaram nas regras (matchedData). crp, ativo, perfil ou usuarioId no
//   corpo do pedido são ignorados: é a proteção contra a atribuição em massa.
const { matchedData } = require('express-validator')
const { prisma } = require('../prisma/client')
const { CAMPOS_DO_ENDERECO } = require('../utils/perfil')

// Campos validados do corpo: os apagados ("" ou null) chegam como null, e os ausentes, como undefined.
// Sem o includeOptionals, o express-validator 7 deixa de fora os campos apagados, e "apagar o
// telefone" não apagaria nada (conferido na versão 7.3.2). O Prisma não mexe no que vem undefined.
const camposValidados = req => matchedData(req, { includeOptionals: true, locations: ['body'] })

const NAO_ENCONTRADO = { error: 'Perfil não encontrado.' }

// ── Profissional ─────────────────────────────────────────────

// Tudo o que o próprio profissional vê e edita. Lista explícita: coluna nova não sai sem querer.
const PERFIL_DO_PROFISSIONAL = {
  bio: true,
  valorSessao: true,
  modalidade: true,
  enderecoCep: true,
  enderecoRua: true,
  enderecoNumero: true,
  enderecoComplemento: true,
  enderecoBairro: true,
  enderecoCidade: true,
  enderecoUf: true,
  situacao: true, // só leitura: a tela avisa "cadastro em análise"
  usuario: { select: { telefone: true } }
}

// O telefone fica em usuarios, e o resto em profissionais: a resposta junta os dois num objeto só
function respostaDoProfissional({ usuario, ...profissional }) {
  return { telefone: usuario ? usuario.telefone : null, ...profissional }
}

// GET /api/profissionais/me
async function meuPerfilProfissional(req, res, next) {
  try {
    const profissional = await prisma.profissional.findUnique({
      where: { usuarioId: req.user.id },
      select: PERFIL_DO_PROFISSIONAL
    })
    if (!profissional) return res.status(404).json(NAO_ENCONTRADO)
    res.json({ perfil: respostaDoProfissional(profissional) })
  } catch (err) {
    next(err)
  }
}

// PATCH /api/profissionais/me: só os campos enviados mudam
async function salvarPerfilProfissional(req, res, next) {
  try {
    // Primeiro o registro de quem está logado; só depois o update, filtrando pelo id que existe
    const atual = await prisma.profissional.findUnique({
      where: { usuarioId: req.user.id },
      select: { id: true }
    })
    if (!atual) return res.status(404).json(NAO_ENCONTRADO)

    const { telefone, ...doProfissional } = camposValidados(req)
    // Quem atende só on-line não tem consultório: o endereço é apagado (LGPD, art. 6º, III: necessidade)
    if (doProfissional.modalidade === 'ONLINE') {
      for (const campo of CAMPOS_DO_ENDERECO) doProfissional[campo] = null
    }

    const salvo = await prisma.profissional.update({
      where: { id: atual.id },
      data: {
        ...doProfissional,
        // Update aninhado: o telefone vai para usuarios na mesma transação. Ou grava tudo, ou nada.
        ...(telefone !== undefined && { usuario: { update: { telefone } } })
      },
      select: PERFIL_DO_PROFISSIONAL
    })
    res.json({ perfil: respostaDoProfissional(salvo) })
  } catch (err) {
    next(err)
  }
}

// ── Paciente ─────────────────────────────────────────────────

// O que a tela Configurações mostra do paciente. Lista explícita: antes ia o registro inteiro
// (data de nascimento, carteirinha, observações), que nenhuma tela usava.
const CADASTRO_DO_PACIENTE = {
  planoSaude: true,
  usuario: { select: { nome: true, email: true, telefone: true } }
}

// GET /api/pacientes/me
async function meuCadastroPaciente(req, res, next) {
  try {
    const paciente = await prisma.paciente.findUnique({
      where: { usuarioId: req.user.id },
      select: CADASTRO_DO_PACIENTE
    })
    if (!paciente) return res.status(404).json(NAO_ENCONTRADO)
    res.json({ paciente })
  } catch (err) {
    next(err)
  }
}

// PATCH /api/pacientes/me: telefone e plano de saúde; só os campos enviados mudam
async function salvarPerfilPaciente(req, res, next) {
  try {
    const atual = await prisma.paciente.findUnique({
      where: { usuarioId: req.user.id },
      select: { id: true }
    })
    if (!atual) return res.status(404).json(NAO_ENCONTRADO)

    const { telefone, planoSaude } = camposValidados(req)
    const paciente = await prisma.paciente.update({
      where: { id: atual.id },
      data: {
        planoSaude,
        ...(telefone !== undefined && { usuario: { update: { telefone } } })
      },
      select: CADASTRO_DO_PACIENTE
    })
    res.json({ paciente })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  meuPerfilProfissional, salvarPerfilProfissional, meuCadastroPaciente, salvarPerfilPaciente, camposValidados
}
