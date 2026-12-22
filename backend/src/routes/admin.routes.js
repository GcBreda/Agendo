// backend/src/routes/admin.routes.js
const { Router } = require('express')
const { body, param } = require('express-validator')
const { authMiddleware, requireRole } = require('../middleware/auth.middleware')
const { validate } = require('../middleware/validate.middleware')
const { listarProfissionais, avaliarProfissional } = require('../controllers/admin.controller')

const router = Router()
router.use(authMiddleware, requireRole('ADMIN'))

router.get('/profissionais', listarProfissionais)
router.patch('/profissionais/:id',
  [
    param('id').isUUID().withMessage('Cadastro inválido.'),
    body('situacao').isString().withMessage('Situação inválida.').bail()
      .isIn(['APROVADO', 'RECUSADO']).withMessage('Situação inválida.')
  ],
  validate,
  avaliarProfissional
)

module.exports = router
