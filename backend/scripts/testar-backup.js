// backend/scripts/testar-backup.js
// Prova que o backup volta: restaura o mais recente num banco provisório, confere e apaga o provisório.
// Uso (dentro de backend):  npm run backup:testar      (ou: npm run backup:testar -- caminho\do\arquivo.bak)
// O banco em uso não é tocado. Fazer todo mês: um backup que nunca foi restaurado não conta.
const path = require('node:path')
const { randomBytes } = require('node:crypto')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
const { chaveDoBackup, pastaDoBackup, restaurar, apagarBanco, conferirRestaurado, ultimoBackup } = require('./lib/backup')

async function main() {
  const chave = chaveDoBackup()
  let arquivo = process.argv[2]
  if (!arquivo) {
    const pasta = pastaDoBackup()
    const nome = ultimoBackup(pasta)
    if (!nome) throw new Error('Nenhum backup na pasta. Rode antes: npm run backup')
    arquivo = path.join(pasta, nome)
  }
  const banco = `agendo_conferencia_${randomBytes(4).toString('hex')}`
  const resumo = await restaurar(arquivo, chave, banco)
  try {
    const { problemas, comProntuario } = await conferirRestaurado(banco, resumo)
    if (problemas.length) throw new Error(`o backup abriu, mas a conferência achou problemas:\n- ${problemas.join('\n- ')}`)
    console.log(`O backup de ${resumo.feitoEm.slice(0, 10)} volta inteiro: ${Object.keys(resumo.linhas).length} tabelas com as mesmas linhas, gatilhos no lugar` +
      (comProntuario ? ' e prontuário aberto com a chave atual.' : '. Não havia prontuário para testar a chave.'))
  } finally {
    await apagarBanco(banco)
  }
}

main().catch(err => { console.error(`TESTE DO BACKUP FALHOU: ${err.message}`); process.exitCode = 1 })
