const { validationResult } = require('express-validator')

function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    // Só a mensagem e o campo: sem "value", a resposta não repete o que foi enviado (no login, a senha)
    return res.status(422).json({ errors: errors.array().map(({ msg, path, location }) => ({ msg, path, location })) })
  }
  next()
}

module.exports = { validate }