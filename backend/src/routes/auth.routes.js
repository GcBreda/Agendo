// backend/src/routes/auth.routes.js
const { Router } = require('express')
const { body }   = require('express-validator')
const { validate, textoOpcional } = require('../middleware/validate.middleware')
const {
  cadastro, login, refresh, logout, solicitarRecuperacao
} = require('../controllers/auth.controller')

const router = Router()

// Mesmos valores do enum Especialidade (schema.prisma) e do campo do Cadastro
const ESPECIALIDADES = ['PSICOLOGIA_CLINICA', 'PSIQUIATRIA', 'TCC', 'PSICANALISE', 'FAMILIAR', 'INFANTIL']

// Campos que só o profissional preenche: obrigatórios só quando o perfil é PROFISSIONAL
const doProfissional = campo => body(campo).if(body('perfil').equals('PROFISSIONAL'))

// Todo campo começa com isString(): objeto, lista e número são recusados (422) antes de chegar ao
// bcrypt ou ao Prisma. Antes, notEmpty() e isIn() deixavam passar, e o servidor respondia erro 500:
// senha como número no login, perfil como lista, telefone como objeto, profissional sem CRP.
// No e-mail também: isEmail() sozinho testa cada item de uma lista, e uma lista vazia passa (Dia 16).
router.post('/cadastro',
  [
    body('nome').isString().withMessage('Nome obrigatório').bail()
      .trim().notEmpty().withMessage('Nome obrigatório')
      .isLength({ max: 120 }).withMessage('Nome muito longo'),
    body('email').isString().withMessage('E-mail inválido').bail()
      .isEmail().withMessage('E-mail inválido'),
    body('cpf').isString().withMessage('CPF inválido').bail().matches(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/).withMessage('CPF inválido'),
    body('senha').isString().withMessage('Senha inválida').bail()
      .isLength({ min: 8 }).withMessage('Senha deve ter pelo menos 8 caracteres'),
    body('perfil').isString().withMessage('Perfil inválido').bail().isIn(['PACIENTE', 'PROFISSIONAL']).withMessage('Perfil inválido'),
    // Opcionais: em branco ("" ou null) pode e é gravado como null; se vierem, são texto (false e 0 dão 422)
    textoOpcional('telefone', 'Telefone inválido')
      .isLength({ max: 20 }).withMessage('Telefone inválido'),
    textoOpcional('planoSaude', 'Plano de saúde inválido')
      .isLength({ max: 100 }).withMessage('Plano de saúde inválido'),
    textoOpcional('dataNascimento', 'Data de nascimento inválida')
      .isISO8601({ strict: true }).withMessage('Data de nascimento inválida'),
    // Profissional: CRP e especialidade obrigatórios
    doProfissional('crp').isString().withMessage('CRP é obrigatório').bail()
      .trim().notEmpty().withMessage('CRP é obrigatório')
      .isLength({ max: 20 }).withMessage('CRP inválido'),
    doProfissional('especialidade').isString().withMessage('Especialidade inválida').bail()
      .isIn(ESPECIALIDADES).withMessage('Especialidade inválida')
  ],
  validate,
  cadastro
)

router.post('/login',
  [
    body('email').isString().bail().isEmail(),
    body('senha').isString().bail().notEmpty()
  ],
  validate,
  login
)

// O token de renovação precisa chegar como texto. Sem esta regra, um objeto como { "not": "" }
// virava filtro do Prisma: no logout, apagava as sessões de todo mundo, sem precisar de login
// (ver "Valor que vem do cliente" no CLAUDE.md). Objeto, número ou lista agora dão 422.
// Sem token (ou null), nada muda: refresh responde 401 e logout não apaga nada.
const tokenDeRenovacao = [
  body('refreshToken').optional({ values: 'null' }).isString().withMessage('Sessão inválida.')
]

router.post('/refresh', tokenDeRenovacao, validate, refresh)
router.post('/logout',  tokenDeRenovacao, validate, logout)

router.post('/recuperar-senha',
  [body('email').isString().bail().isEmail()],
  validate,
  solicitarRecuperacao
)

module.exports = router
