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

// Igual ao textoOpcional, mas tira os espaços das pontas antes: "   " também conta como em branco
// e vira null. Usado no perfil (Dia 27), onde a pessoa apaga um campo e salva.
// Fica separado para não mudar o cadastro, que usa o textoOpcional.
function textoOpcionalAparado(campo, mensagem) {
  return body(campo)
    .customSanitizer(valor => (typeof valor === 'string' ? valor.trim() : valor))
    .customSanitizer(valor => (valor === '' ? null : valor))
    .optional({ values: 'null' })
    .isString().withMessage(mensagem).bail()
}

// Telefone opcional do perfil: em branco apaga; se vier, até 20 caracteres, só algarismos, espaço,
// parênteses, + e -. O tamanho é o mesmo do cadastro; a lista de caracteres é a mais.
const CARACTERES_DE_TELEFONE = /^[0-9()+\-\s]+$/
function telefoneOpcional(campo = 'telefone') {
  return textoOpcionalAparado(campo, 'Telefone inválido')
    .isLength({ max: 20 }).withMessage('Telefone inválido')
    .matches(CARACTERES_DE_TELEFONE).withMessage('Telefone inválido')
}

// Valor em reais: número ou texto com ponto e até 2 casas (180, "180", "180.5", "180.50"),
// de R$ 1,00 a R$ 10.000,00. Recusa vazio, null, vírgula ("180,50": a tela troca pelo ponto antes
// de enviar), "1e2", negativo, objeto e lista. Mesmo cuidado do SO_ALGARISMOS de "Meus horários":
// só confere texto com o formato certo, para a conferência e a gravação lerem o mesmo número.
// Depois de conferido, vira texto com 2 casas ("180.50"): o Prisma grava no Decimal sem passar
// por número quebrado do JavaScript.
const REAIS = /^\d{1,5}(\.\d{1,2})?$/
const MENSAGEM_VALOR = 'Valor da sessão inválido: use de 1,00 a 10.000,00.'
function valorEmReais(campo) {
  return body(campo)
    .optional()
    .custom(valor => {
      const texto = typeof valor === 'number' && Number.isFinite(valor) ? String(valor) : valor
      if (typeof texto !== 'string' || !REAIS.test(texto)) return false
      const numero = Number(texto)
      return numero >= 1 && numero <= 10000
    }).withMessage(MENSAGEM_VALOR).bail()
    .customSanitizer(valor => Number(valor).toFixed(2))
}

module.exports = { validate, textoOpcional, textoOpcionalAparado, telefoneOpcional, valorEmReais }
