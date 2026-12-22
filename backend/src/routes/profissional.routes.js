 const { Router } = require('express')
const { body } = require('express-validator')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const {
  validate, textoOpcionalAparado, telefoneOpcional, valorEmReais
} = require('../middleware/validate.middleware')
const { prisma } = require('../prisma/client')
const { meusHorarios, salvarMeusHorarios } = require('../controllers/horarios.controller')
const { meuPerfilProfissional, salvarPerfilProfissional } = require('../controllers/perfil.controller')
const {
  DIAS_SEMANA, LIMITES, MENSAGEM_DURACAO, MENSAGEM_INTERVALO,
  duracaoValida, intervaloValido, errosDasFaixas
} = require('../utils/agenda')
const {
  MODALIDADES, UFS, LIMITE_BIO, ENDERECO, ENDERECO_PUBLICO, atendePresencial, FORMATO_CEP, cepComHifen
} = require('../utils/perfil')

const router = Router()

// ── Perfil do profissional logado (Dia 27) ───────────────────
// Telefone, apresentação, valor da sessão, forma de atendimento e endereço do consultório.
// PATCH: só o que vem no pedido muda; "" ou null apaga os campos opcionais.

// Cada campo do endereço: texto, sem espaços nas pontas, em branco = null, com tamanho máximo.
// A UF aceita minúscula e é gravada em maiúscula; o CEP aceita sem hífen e é gravado com.
function regraDoEndereco({ campo, max, invalido }) {
  const regra = textoOpcionalAparado(campo, invalido).isLength({ max }).withMessage(invalido).bail()
  if (campo === 'enderecoUf') return regra.toUpperCase().isIn(UFS).withMessage(invalido)
  if (campo === 'enderecoCep') return regra.matches(FORMATO_CEP).withMessage(invalido).bail().customSanitizer(cepComHifen)
  return regra
}

const MENSAGEM_MODALIDADE = 'Forma de atendimento inválida.'

const regrasDoPerfilProfissional = [
  telefoneOpcional(),
  textoOpcionalAparado('bio', 'Apresentação inválida.')
    .isLength({ max: LIMITE_BIO }).withMessage(`Apresentação: até ${LIMITE_BIO} caracteres.`),
  valorEmReais('valorSessao'),
  body('modalidade').optional()
    .isString().withMessage(MENSAGEM_MODALIDADE).bail()
    .isIn(MODALIDADES).withMessage(MENSAGEM_MODALIDADE),
  // Endereço e forma de atendimento vão juntos: um campo do endereço sem a forma é recusado
  ...ENDERECO.map(({ campo }) => body(campo)
    .custom((valor, { req }) => valor === undefined || req.body.modalidade !== undefined)
    .withMessage('Envie a forma de atendimento junto com o endereço.')),
  ...ENDERECO.map(regraDoEndereco),
  // Quem atende presencialmente precisa de rua, número, bairro, cidade e UF
  ...ENDERECO.filter(e => e.obrigatorio).map(({ campo, obrigatorio }) => body(campo)
    .if(body('modalidade').custom(atendePresencial))
    .custom(valor => typeof valor === 'string' && valor !== '').withMessage(obrigatorio))
]

router.get('/me', authMiddleware, requireRole('PROFISSIONAL'), meuPerfilProfissional)
router.patch('/me', authMiddleware, requireRole('PROFISSIONAL'), regrasDoPerfilProfissional, validate, salvarPerfilProfissional)

// ── "Meus horários" do profissional logado ───────────────────

// Aceita 50 ou "50"; recusa 50.5, "", "1e2", "0x32", lista e objeto. Só depois de conferir vira número (toInt).
// Texto só vale com algarismos: assim a conferência (Number) e a conversão (toInt) leem o mesmo número.
// Sem isso, "0x32" passava na conferência como 50 e era gravado como 0.
const SO_ALGARISMOS = /^\d+$/
const numero = regra => valor =>
  (typeof valor === 'number' || (typeof valor === 'string' && SO_ALGARISMOS.test(valor))) && regra(Number(valor))

const regrasDosHorarios = [
  body('duracaoMin').custom(numero(duracaoValida)).withMessage(MENSAGEM_DURACAO).bail().toInt(),
  body('intervaloMin').custom(numero(intervaloValido)).withMessage(MENSAGEM_INTERVALO).bail().toInt(),
  // As faixas: uma lista e, juntas, as regras da tela (utils/agenda.js): dia da semana, formato HH:MM,
  // fim depois do início, tamanho de pelo menos uma consulta, até 4 por dia e sem sobreposição no dia
  body('faixas')
    .isArray({ max: DIAS_SEMANA.length * LIMITES.faixasPorDia })
    .withMessage(`Envie a lista de faixas de atendimento, com até ${LIMITES.faixasPorDia} por dia.`)
    .bail()
    .custom((faixas, { req }) => {
      const [primeiro] = errosDasFaixas(faixas, req.body.duracaoMin)
      if (primeiro) throw new Error(primeiro)
      return true
    })
]

router.get('/me/horarios', authMiddleware, requireRole('PROFISSIONAL'), meusHorarios)
router.put('/me/horarios', authMiddleware, requireRole('PROFISSIONAL'), regrasDosHorarios, validate, salvarMeusHorarios)

// ── Lista pública (sem login), usada pelo Agendar ────────────
// Só o que a tela mostra e o que é público num consultório: nome, CRP, especialidade, bio, valor e
// duração. Antes ia o registro inteiro, com o e-mail, o usuarioId e o criadoEm (Dia 18; LGPD, art. 6º,
// necessidade). O nome continua em "usuario.nome", o formato que o Agendar lê.
// Desde o Dia 27, também a forma de atendimento e o bairro, a cidade e a UF do consultório. Rua,
// número, complemento e CEP não: muitos psicólogos atendem em casa, e o endereço completo vai só
// para quem tem consulta marcada. O telefone do profissional também não.
// A rota GET /:id saiu no Dia 18 (decisão de 15/12): nenhuma tela usava, e ela devolvia o mesmo e-mail.
const CAMPOS_PUBLICOS = {
  id: true, crp: true, especialidade: true, bio: true, valorSessao: true, duracaoPadrao: true,
  modalidade: true, ...Object.fromEntries(ENDERECO_PUBLICO.map(campo => [campo, true])),
  usuario: { select: { nome: true } }
}

router.get('/', async (req, res, next) => {
  try {
    const profissionais = await prisma.profissional.findMany({
      where: { ativo: true },
      select: CAMPOS_PUBLICOS
    })
    res.json({ profissionais })
  } catch (err) { next(err) }
})

module.exports = router
