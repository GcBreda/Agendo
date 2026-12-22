const { resumoDoErro, ondeAconteceu, registrar } = require('../utils/log')

function errorHandler(err, req, res, next) {
  // Log: método, caminho (sem o que vem depois do "?"), tipo e código do erro. Nunca a mensagem dos erros
  // do Prisma nem a do JSON quebrado, que trazem os dados do pedido (ver utils/log.js).
  const caminho = String(req.originalUrl || '').split('?')[0]
  registrar.erro(`[Erro] ${req.method} ${caminho} → ${resumoDoErro(err)}`)

  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Registro duplicado.' })
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Registro não encontrado.' })
  }
  // JSON quebrado: a mensagem original repete um pedaço do que foi enviado
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Dados em formato inválido.' })
  }

  const status = err.status || 500
  // Erro inesperado: onde aconteceu, para quem for consertar (só "arquivo:linha", sem dados)
  const onde = ondeAconteceu(err)
  if (status === 500 && onde) registrar.erro(onde)
  res.status(status).json({
    error: status === 500 ? 'Erro interno do servidor.' : err.message
  })
}

module.exports = { errorHandler }
