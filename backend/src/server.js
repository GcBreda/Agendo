require('dotenv').config()
const app = require('./app')
const { registrar } = require('./utils/log')

const PORT = process.env.PORT || 3001
app.listen(PORT, () => registrar.info(`Agendô API rodando na porta ${PORT}`))

module.exports = app
