// backend/scripts/backup.js
// Faz um backup cifrado do banco. Uso (dentro de backend):  npm run backup
// Todo dia, sozinho: Agendador de Tarefas do Windows (docs/backup.md).
//
// .env: BACKUP_KEY (node scripts/gerar-chave-backup.js), BACKUP_DIR (a pasta) e, se quiser uma segunda
// cópia, BACKUP_DIR_COPIA (outro disco ou uma pasta que sincroniza com a nuvem: o arquivo já vai cifrado).
const fs = require('node:fs')
const path = require('node:path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
const { chaveDoBackup, pastaDoBackup, fazerBackup, lerCifrado, limparVencidos } = require('./lib/backup')

async function main() {
  const chave = chaveDoBackup()
  const pasta = pastaDoBackup()
  const { arquivo, resumo, bytes } = await fazerBackup(pasta, chave)
  const total = Object.values(resumo.linhas).reduce((a, b) => a + b, 0)
  console.log(`Backup feito e conferido: ${path.basename(arquivo)} (${Math.ceil(bytes / 1024)} KB, ${total} linhas).`)

  // Só depois de haver um backup novo e bom é que os vencidos saem
  const vencidos = limparVencidos(pasta)
  if (vencidos) console.log(`${vencidos} cópia(s) vencida(s) apagada(s).`)

  const outra = process.env.BACKUP_DIR_COPIA
  if (!outra) return console.log('Aviso: sem BACKUP_DIR_COPIA, a única cópia está nesta pasta.')
  if (!fs.existsSync(outra)) throw new Error('O backup foi feito, mas a pasta do BACKUP_DIR_COPIA não existe ou o disco não está ligado.')
  const destino = path.join(outra, path.basename(arquivo))
  fs.copyFileSync(arquivo, destino, fs.constants.COPYFILE_EXCL)
  await lerCifrado(destino, chave)
  limparVencidos(outra)
  console.log('Segunda cópia feita e conferida.')
}

main().catch(err => { console.error(`BACKUP NÃO CONCLUÍDO: ${err.message}`); process.exitCode = 1 })
