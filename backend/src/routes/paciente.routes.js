const { Router } = require('express')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const { validate, textoOpcionalAparado, telefoneOpcional } = require('../middleware/validate.middleware')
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

module.exports = router
