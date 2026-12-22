// backend/scripts/gerar-chave-prontuario.js
// Gera a PRONTUARIO_KEY (32 bytes aleatórios em base64) e grava no .env local SEM exibi-la.
//
// Uso (dentro de backend):  node scripts\gerar-chave-prontuario.js
// Opcional: caminho de outro arquivo .env como argumento.
//
// Se o arquivo já tiver uma PRONTUARIO_KEY preenchida, nada é alterado:
// trocar a chave tornaria ilegíveis os prontuários já cifrados.

const path = require('node:path')
const { gravarChave } = require('./lib/chave')

const arquivo = process.argv[2] || path.join(__dirname, '..', '.env')
const nome = path.basename(arquivo)

if (gravarChave(arquivo, 'PRONTUARIO_KEY')) {
  console.log(`Chave criada em ${nome} (valor não exibido).`)
  console.log('Guarde uma cópia num gerenciador de senhas: sem ela, os prontuários cifrados não podem ser lidos.')
} else {
  console.log(`Já existe uma PRONTUARIO_KEY em ${nome}; nada foi alterado.`)
}
