// backend/scripts/gerar-chave-backup.js
// Gera a BACKUP_KEY (32 bytes) e grava no .env local SEM exibi-la. É outra chave, e não a PRONTUARIO_KEY.
// Uso (dentro de backend):  node scripts\gerar-chave-backup.js
// Se já houver uma, nada muda: trocar a chave deixaria os backups antigos sem abrir.
const path = require('node:path')
const { gravarChave } = require('./lib/chave')

const arquivo = process.argv[2] || path.join(__dirname, '..', '.env')
if (gravarChave(arquivo, 'BACKUP_KEY')) {
  console.log(`BACKUP_KEY criada em ${path.basename(arquivo)} (valor não exibido).`)
  console.log('Guarde uma cópia dela e da PRONTUARIO_KEY num gerenciador de senhas, longe dos backups: sem elas, eles não abrem.')
} else {
  console.log(`Já existe uma BACKUP_KEY em ${path.basename(arquivo)}; nada foi alterado.`)
}
