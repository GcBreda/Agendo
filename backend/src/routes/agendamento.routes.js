const { Router } = require('express')
const { body, query, param } = require('express-validator')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const { validate } = require('../middleware/validate.middleware')
const {
  horariosDisponiveis, criar, listar, cancelar, realizar, registrarFalta
} = require('../controllers/agendamento.controller')

const router = Router()

router.use(authMiddleware)

router.get('/disponiveis',
  [
    query('profissionalId').notEmpty(),
    query('data').isDate()
  ],
  validate,
  horariosDisponiveis
)

router.get('/', listar)

router.post('/',
  requireRole('PACIENTE'),
  [
    body('profissionalId').isUUID(),
    body('dataHora').isISO8601(),
    body('tipoSessao').isIn(['AVALIACAO_INICIAL','ACOMPANHAMENTO','TCC','PSICANALISE'])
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