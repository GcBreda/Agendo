const { Router } = require('express')
const { body, query, param } = require('express-validator')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const { validate, textoOpcionalAparado } = require('../middleware/validate.middleware')
const {
  horariosDisponiveis, criar, listar, cancelar, confirmar, realizar, registrarFalta
} = require('../controllers/agendamento.controller')
const { lerObservacao, salvarObservacao } = require('../controllers/observacao.controller')

const router = Router()

router.use(authMiddleware)

// isString() primeiro: com "?profissionalId[not]=x" ou o parâmetro repetido, o valor vira objeto ou
// lista; sem essa regra, ele chegava ao Prisma e o servidor respondia erro 500.
router.get('/disponiveis',
  [
    query('profissionalId').isString().bail().isUUID(),
    query('data').isString().bail().isDate()
  ],
  validate,
  horariosDisponiveis
)

// O administrador não vê consultas: ele só cuida do cadastro dos profissionais
router.get('/', requireRole('PACIENTE', 'PROFISSIONAL'), listar)

router.post('/',
  requireRole('PACIENTE'),
  [
    body('profissionalId').isString().bail().isUUID(),
    body('dataHora').isString().bail().isISO8601(),
    body('tipoSessao').isString().bail().isIn(['AVALIACAO_INICIAL','ACOMPANHAMENTO','TCC','PSICANALISE'])
    // "observacoes" saiu no Dia 30: se vier no pedido, é ignorada. As observações práticas da consulta
    // são do profissional e ficam cifradas (rotas /:id/observacoes, abaixo).
  ],
  validate,
  criar
)

// O id vem da URL: só segue se for um UUID, como os ids das consultas
const idDaConsulta = [param('id').isUUID().withMessage('Consulta inválida.')]

// Antes do horário: paciente ou profissional da consulta cancelam
router.patch('/:id/cancelar', idDaConsulta, validate, cancelar)

// Antes do horário: o profissional confirma, e nasce o vínculo com o paciente (22/12)
router.patch('/:id/confirmar', requireRole('PROFISSIONAL'), idDaConsulta, validate, confirmar)

// Depois do horário: o profissional registra se o paciente compareceu ou faltou
router.patch('/:id/realizar', requireRole('PROFISSIONAL'), idDaConsulta, validate, realizar)
router.patch('/:id/falta',    requireRole('PROFISSIONAL'), idDaConsulta, validate, registrarFalta)

// ── Observações práticas da consulta (Dia 30) ───────────────
// Só o profissional da consulta lê e escreve (o controller confere o dono da consulta); o texto fica
// cifrado no banco. Até 300 caracteres: são lembretes práticos, e o que é clínico vai no prontuário.
// PUT com texto em branco ("" ou null) apaga. Sem o campo "texto", 422.
const regrasDaObservacao = [
  body('texto').custom(valor => valor !== undefined).withMessage('Envie o texto das observações (em branco para apagar).'),
  textoOpcionalAparado('texto', 'Observações inválidas.')
    .isLength({ max: 300 }).withMessage('Observações: até 300 caracteres.')
]
router.get('/:id/observacoes', requireRole('PROFISSIONAL'), idDaConsulta, validate, lerObservacao)
router.put('/:id/observacoes', requireRole('PROFISSIONAL'), idDaConsulta, regrasDaObservacao, validate, salvarObservacao)

module.exports = router