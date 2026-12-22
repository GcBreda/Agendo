const { body, validationResult } = require('express-validator')

function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    // Só a mensagem e o campo: sem "value", a resposta não repete o que foi enviado (no login, a senha)
    return res.status(422).json({ errors: errors.array().map(({ msg, path, location }) => ({ msg, path, location })) })
  }
  next()
}

// Campo de texto opcional (telefone, plano de saúde, data de nascimento, observações).
// - Ausente, null ou "" (campo deixado em branco na tela) = "não informado". O "" vira null,
//   e é null que chega ao controller e ao banco.
// - Qualquer outro valor precisa ser texto: false, 0, lista e objeto recebem 422.
// Antes era optional({ values: 'falsy' }), que pula sem conferir tudo o que é "falso" no JavaScript,
// inclusive false e 0. Esses valores chegavam ao Prisma: o servidor respondia erro 500, ou gravava calado.
// Como funciona: o primeiro passo troca "" por null. O express-validator confere o optional() de novo
// antes de cada passo (lib/chain/context-runner-impl.js), então os passos seguintes pulam o null.
// Depois desta função, a rota encadeia o resto da regra (tamanho máximo, formato da data).
function textoOpcional(campo, mensagem) {
  return body(campo)
    .customSanitizer(valor => (valor === '' ? null : valor))
    .optional({ values: 'null' })
    .isString().withMessage(mensagem).bail()
}

module.exports = { validate, textoOpcional }
