// backend/src/prisma/client.js
// Singleton do Prisma Client — evita múltiplas conexões em desenvolvimento

const { PrismaClient } = require('@prisma/client')

const globalForPrisma = globalThis

// Sem o nível 'error': nele o Prisma escreve a mensagem inteira do erro, com os dados do pedido
// (e-mail, CPF, hash da senha). Quem registra o erro é o error.middleware, só com tipo e código.
// 'query' (só em desenvolvimento) mostra o SQL com $1, $2..., sem os valores.
const NIVEIS_DE_LOG = process.env.NODE_ENV === 'development' ? ['query'] : []

const prisma = globalForPrisma.prisma ?? new PrismaClient({ log: NIVEIS_DE_LOG })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

module.exports = { prisma, NIVEIS_DE_LOG }
