const { Router } = require('express')
const { body, param } = require('express-validator')
const { authMiddleware } = require('../middleware/auth.middleware')
const { validate, textoOpcionalAparado } = require('../middleware/validate.middleware')
const {
  listarPorPaciente, listarVersoes, criar, atualizar, soProfissional, registrarEntradaInvalida
} = require('../controllers/prontuario.controller')

const router = Router()

// Vínculo, consentimento e registro de acesso ficam no controller, na mesma transação do conteúdo
router.use(authMiddleware, soProfissional)

const conferir = [registrarEntradaInvalida, validate]
const uuid = campo => param(campo).isUUID().withMessage('Identificador inválido.')

const regrasDoConteudo = [
  body('anotacoes').isString().withMessage('Escreva as anotações da sessão.').bail()
    .trim().notEmpty().withMessage('Escreva as anotações da sessão.').bail()
    .isLength({ max: 20000 }).withMessage('Anotações: até 20.000 caracteres.'),
  // Sem formato fixo: há mais de uma edição da CID em uso
  textoOpcionalAparado('cid', 'CID inválida.').isLength({ max: 20 }).withMessage('CID: até 20 caracteres.'),
  textoOpcionalAparado('lembretes', 'Lembrete inválido.').isLength({ max: 500 }).withMessage('Lembrete: até 500 caracteres.')
]

router.get('/paciente/:pacienteId', uuid('pacienteId'), conferir, listarPorPaciente)
router.get('/:id/versoes', uuid('id'), conferir, listarVersoes)
router.post('/', body('agendamentoId').isString().bail().isUUID().withMessage('Consulta inválida.'), regrasDoConteudo, conferir, criar)
router.put('/:id', uuid('id'),
  body('versaoAtual').custom(v => Number.isInteger(v) && v >= 1 && v < 100000).withMessage('Versão inválida.'),
  regrasDoConteudo, conferir, atualizar)

module.exports = router
