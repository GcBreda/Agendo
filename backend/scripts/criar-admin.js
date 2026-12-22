// backend/scripts/criar-admin.js
// Cria uma conta de administrador. É o único jeito: o Cadastro do site não aceita esse perfil.
//
// Uso (dentro de backend):  node scripts\criar-admin.js
// Pergunta nome, e-mail, CPF e senha. A senha não aparece na tela e só o hash vai para o banco.
require('dotenv').config()
const readline = require('node:readline')
const bcrypt = require('bcryptjs')
const { prisma } = require('../src/prisma/client')

const SENHA_MINIMA = 12 // maior que a dos outros perfis: esta conta decide quem atende

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
const respostas = rl[Symbol.asyncIterator]()
async function perguntar(texto, escondido = false) {
  process.stdout.write(texto)
  const escrever = rl._writeToOutput
  if (escondido) rl._writeToOutput = () => {} // não mostra o que é digitado
  const { value, done } = await respostas.next()
  rl._writeToOutput = escrever
  if (escondido) process.stdout.write('\n')
  return done ? '' : value.trim()
}

async function main() {
  const nome = await perguntar('Nome: ')
  const email = (await perguntar('E-mail: ')).toLowerCase()
  const cpf = await perguntar('CPF (000.000.000-00): ')
  const senha = await perguntar(`Senha (pelo menos ${SENHA_MINIMA} caracteres, não aparece): `, true)
  if (!nome || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Nome ou e-mail inválido.')
  if (!/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(cpf)) throw new Error('CPF inválido: use 000.000.000-00.')
  if (senha.length < SENHA_MINIMA) throw new Error(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`)

  const senhaHash = await bcrypt.hash(senha, 12)
  await prisma.usuario.create({ data: { nome, email, cpf, senhaHash, perfil: 'ADMIN' }, select: { id: true } })
  console.log('Administrador criado. Entre pelo login do site.')
}

main()
  .catch(err => {
    // Nada de mensagem do Prisma: ela traz os dados digitados
    console.error(err.code === 'P2002' ? 'Já existe uma conta com este e-mail ou CPF.' : err.code || err.name !== 'Error' ? `Não foi possível criar (${err.code || err.name}).` : err.message)
    process.exitCode = 1
  })
  .finally(() => { rl.close(); return prisma.$disconnect() })
