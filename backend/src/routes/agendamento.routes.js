const { Router } = require('express')
const { body, query, param } = require('express-validator')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const { validate, textoOpcional } = require('../middleware/validate.middleware')
const {
  horariosDisponiveis, criar, listar, cancelar, realizar, registrarFalta
} = require('../controllers/agendamento.controller')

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

router.get('/', listar)

router.post('/',
  requireRole('PACIENTE'),
  [
    body('profissionalId').isString().bail().isUUID(),
    body('dataHora').isString().bail().isISO8601(),
    body('tipoSessao').isString().bail().isIn(['AVALIACAO_INICIAL','ACOMPANHAMENTO','TCC','PSICANALISE']),
    // Opcional: em branco vira null; se vier, texto de até 1000 letras (objeto, false e 0 davam erro 500)
    textoOpcional('observacoes', 'Observações inválidas')
      .isLength({ max: 1000 }).withMessage('Observações com mais de 1000 letras')
  ],
  validate,
  criar
)

// O id vem da URL: só segue se for um UUID, como os ids das consultas
const idDaConsulta = [param('id').isUUID().withMessage('Consulta inválida.')]

// Antes do horário: paciente ou profissional da consulta cancelam
router.patch('/:id/cancelar', idDaConsulta, validate, cancelar)

// Depois do horário: o profissional registra se o paciente compareceu ou faltou
router.patch('/:id/realizar', requireRole('PROFISSIONAL'), idDaConsulta, validate, realizar)
router.patch('/:id/falta',    requireRole('PROFISSIONAL'), idDaConsulta, validate, registrarFalta)

module.exports = router