const { Router } = require('express')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const { validate, textoOpcionalAparado, telefoneOpcional } = require('../middleware/validate.middleware')
const { body } = require('express-validator')
const { lerConsentimento, aceitar, revogar } = require('../controllers/consentimento.controller')
const { meuCadastroPaciente, salvarPerfilPaciente } = require('../controllers/perfil.controller')

const router = Router()

// Só o paciente logado, e só o próprio cadastro: o servidor sabe quem é pela sessão (Dia 27).
// Antes, o profissional que chamasse GET /me recebia { paciente: null }; agora recebe 403.
router.use(authMiddleware, requireRole('PACIENTE'))

router.get('/me', meuCadastroPaciente)

// Telefone e plano de saúde. "" ou null apaga; o que não vem fica como está.
router.patch('/me',
  [
    telefoneOpcional(),
    textoOpcionalAparado('planoSaude', 'Plano de saúde inválido')
      .isLength({ max: 100 }).withMessage('Plano de saúde inválido')
  ],
  validate,
  salvarPerfilPaciente
)

// Termo do prontuário (22/12): ler, aceitar e revogar o próprio consentimento
router.get('/me/consentimento', lerConsentimento)
router.post('/me/consentimento',
  body('versaoTermo').isString().withMessage('Informe a versão do termo.').bail().isLength({ min: 1, max: 20 }).withMessage('Informe a versão do termo.'),
  validate,
  aceitar
)
router.post('/me/consentimento/revogar', revogar)

module.exports = router
