// backend/scripts/restaurar-backup.js
// Restaura um backup num banco NOVO. Uso (dentro de backend):
//   npm run backup:restaurar -- caminho\do\arquivo.bak agendo_restaurado
// Não mexe no banco em uso e recusa um nome que já existe. Para usar o restaurado, troque o nome do banco
// na DATABASE_URL do .env. Antes, leia docs/backup.md: o que mudou depois do backup (como um consentimento
// revogado) não está nele.
const path = require('node:path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
const { chaveDoBackup, restaurar, conferirRestaurado } = require('./lib/backup')

async function main() {
  const [arquivo, banco] = process.argv.slice(2)
  if (!arquivo || !banco) throw new Error('use: npm run backup:restaurar -- arquivo.bak nome_do_banco_novo')
  const resumo = await restaurar(arquivo, chaveDoBackup(), banco)
  const { problemas } = await conferirRestaurado(banco, resumo)
  console.log(`Restaurado em "${banco}": o banco como estava em ${resumo.feitoEm}.`)
  if (problemas.length) throw new Error(`confira antes de usar:\n- ${problemas.join('\n- ')}`)
  console.log('O que mudou depois dessa hora não está nele. Antes de usar, refaça, por exemplo, os consentimentos revogados (docs/backup.md).')
}

main().catch(err => { console.error(`RESTAURAÇÃO: ${err.message}`); process.exitCode = 1 })
