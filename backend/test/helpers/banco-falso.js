// backend/test/helpers/banco-falso.js
// Um "Prisma" em memória, só com o que as rotas da agenda usam, para testar as rotas sem PostgreSQL.
//
// Como entra no app: src/prisma/client.js reaproveita globalThis.prisma quando ele existe.
// O teste faz globalThis.prisma = criarBancoFalso(...) ANTES de carregar o app.
// Ele não substitui os testes com banco de verdade (gatilhos.test.js): só cobre regras de rota.
// Todos os dados usados com ele são fictícios.

const { randomUUID } = require('node:crypto')

// Aplica um "select" simples do Prisma: devolve só os campos pedidos com true
function escolher(obj, select) {
  if (!obj) return null
  if (!select) return { ...obj }
  const saida = {}
  for (const [campo, quer] of Object.entries(select)) if (quer === true) saida[campo] = obj[campo]
  return saida
}

// Filtro de igualdade simples, como o Prisma faz: campo com valor undefined é IGNORADO (não filtra nada).
// É de propósito: assim o teste reproduz a falha de "paciente?.id" (ver CLAUDE.md).
const combina = (registro, where = {}) =>
  Object.entries(where).every(([campo, valor]) => valor === undefined || registro[campo] === valor)

// Filtro de data do Prisma: { gte, gt, lte, lt }, qualquer combinação
const noIntervalo = (data, f) => !f ||
  ((f.gte === undefined || data >= f.gte) && (f.gt === undefined || data > f.gt) &&
   (f.lte === undefined || data <= f.lte) && (f.lt === undefined || data < f.lt))

// Igualdade, "{ in: [...] }" e "{ not: valor }", como no Prisma; valor undefined é IGNORADO.
// O "not" está aqui para o teste reproduzir o logout que apagava todas as sessões com { "not": "" }.
const combinaComFiltro = (registro, where = {}) =>
  Object.entries(where).every(([campo, valor]) => {
    if (valor === undefined) return true
    if (valor !== null && typeof valor === 'object') {
      if (Array.isArray(valor.in)) return valor.in.includes(registro[campo])
      if ('not' in valor) return registro[campo] !== valor.not
    }
    return registro[campo] === valor
  })

// Igualdade e "{ in: [...] }", como no Prisma; valor undefined é IGNORADO, como em "combina"
const combinaComIn = (registro, where = {}) =>
  Object.entries(where).every(([campo, valor]) =>
    valor === undefined ||
    (valor !== null && typeof valor === 'object' && Array.isArray(valor.in)
      ? valor.in.includes(registro[campo])
      : registro[campo] === valor))

function criarBancoFalso(inicial = {}) {
  const db = {
    usuarios: [], pacientes: [], profissionais: [], disponibilidades: [], agendamentos: [], pagamentos: [], refreshTokens: [],
    ...structuredClone(inicial)
  }

  const disponibilidadesDe = (profissionalId, filtro = {}) =>
    db.disponibilidades.filter(d => d.profissionalId === profissionalId && (filtro.ativo === undefined || d.ativo === filtro.ativo))

  const acharProfissional = where =>
    db.profissionais.find(p => (where.id ? p.id === where.id : p.usuarioId === where.usuarioId)) || null

  const cliente = {
    _dados: db,

    usuario: {
      // Pelo id ou pelo e-mail (recuperar senha busca pelo e-mail)
      findUnique: async ({ where, select }) => escolher(
        db.usuarios.find(u => (where.id !== undefined ? u.id === where.id : u.email === where.email)), select),
      // Cadastro: procura e-mail ou CPF repetido ({ OR: [{ email }, { cpf }] })
      findFirst: async ({ where }) => db.usuarios.find(u => (where.OR || [where]).some(c => combina(u, c))) || null,
      // Cadastro: cria o usuário e, junto, o paciente ou o profissional (o "create" aninhado do Prisma)
      create: async ({ data, select }) => {
        const { paciente, profissional, ...campos } = data
        const usuario = { id: randomUUID(), ...campos }
        db.usuarios.push(usuario)
        if (paciente?.create) db.pacientes.push({ id: randomUUID(), usuarioId: usuario.id, ...paciente.create })
        if (profissional?.create) db.profissionais.push({ id: randomUUID(), usuarioId: usuario.id, ativo: true, ...profissional.create })
        return escolher(usuario, select)
      }
    },

    paciente: {
      findUnique: async ({ where }) => db.pacientes.find(p => p.usuarioId === where.usuarioId) || null
    },

    profissional: {
      findUnique: async ({ where, include, select }) => {
        const p = acharProfissional(where)
        if (!p) return null
        if (include?.disponibilidades) return { ...p, disponibilidades: disponibilidadesDe(p.id).map(d => ({ ...d })) }
        const saida = escolher(p, select)
        if (select?.usuario) saida.usuario = escolher(db.usuarios.find(u => u.id === p.usuarioId), select.usuario.select)
        if (select?.disponibilidades) {
          const pedido = select.disponibilidades
          saida.disponibilidades = disponibilidadesDe(p.id, pedido.where).map(d => escolher(d, pedido.select))
        }
        return saida
      },
      update: async ({ where, data }) => {
        const p = acharProfissional(where)
        Object.assign(p, data)
        return { ...p }
      }
    },

    disponibilidade: {
      deleteMany: async ({ where }) => {
        const antes = db.disponibilidades.length
        db.disponibilidades = db.disponibilidades.filter(d => d.profissionalId !== where.profissionalId)
        return { count: antes - db.disponibilidades.length }
      },
      createMany: async ({ data }) => {
        for (const d of data) db.disponibilidades.push({ id: randomUUID(), ativo: true, ...d })
        return { count: data.length }
      }
    },

    agendamento: {
      // Busca pelo id; "include" traz o paciente e o profissional da consulta
      findUnique: async ({ where, include }) => {
        const a = db.agendamentos.find(x => x.id === where.id)
        if (!a) return null
        const saida = { ...a }
        if (include?.paciente) saida.paciente = { ...db.pacientes.find(p => p.id === a.pacienteId) }
        if (include?.profissional) saida.profissional = { ...db.profissionais.find(p => p.id === a.profissionalId) }
        return saida
      },
      // Gravação condicional: muda só as consultas que ainda combinam com o "where" e diz quantas
      updateMany: async ({ where, data }) => {
        const alvos = db.agendamentos.filter(a => combinaComIn(a, where))
        for (const a of alvos) Object.assign(a, data)
        return { count: alvos.length }
      },
      findMany: async ({ where, select }) => db.agendamentos
        .filter(a => a.profissionalId === where.profissionalId)
        .filter(a => noIntervalo(a.dataHora, where.dataHora))
        .filter(a => !where.status?.in || where.status.in.includes(a.status))
        .map(a => escolher(a, select)),
      // Como o índice agendamentos_horario_em_aberto_key do banco: duas consultas em aberto no mesmo
      // horário do mesmo profissional dão o erro P2002 do Prisma
      create: async ({ data }) => {
        const novo = { id: randomUUID(), duracaoMin: 50, status: 'PENDENTE', ...data }
        const emAberto = s => s === 'PENDENTE' || s === 'CONFIRMADO'
        const repetida = emAberto(novo.status) && db.agendamentos.some(a => emAberto(a.status) &&
          a.profissionalId === novo.profissionalId && a.dataHora.getTime() === novo.dataHora.getTime())
        if (repetida) {
          throw Object.assign(new Error('Unique constraint failed (banco falso)'),
            { name: 'PrismaClientKnownRequestError', code: 'P2002' })
        }
        db.agendamentos.push(novo)
        return { ...novo }
      }
    },

    pagamento: {
      findMany: async ({ where, orderBy } = {}) => {
        const lista = db.pagamentos.filter(p => combina(p, where)).map(p => ({ ...p }))
        if (orderBy?.criadoEm) lista.sort((a, b) => (orderBy.criadoEm === 'desc' ? b.criadoEm - a.criadoEm : a.criadoEm - b.criadoEm))
        return lista
      }
    },

    // Sessões (token de renovação do login)
    refreshToken: {
      findUnique: async ({ where, include }) => {
        const t = db.refreshTokens.find(r => r.token === where.token)
        if (!t) return null
        return include?.usuario ? { ...t, usuario: { ...db.usuarios.find(u => u.id === t.usuarioId) } } : { ...t }
      },
      create: async ({ data }) => {
        const novo = { id: randomUUID(), ...data }
        db.refreshTokens.push(novo)
        return { ...novo }
      },
      delete: async ({ where }) => {
        const i = db.refreshTokens.findIndex(r => r.id === where.id)
        return i === -1 ? null : db.refreshTokens.splice(i, 1)[0]
      },
      deleteMany: async ({ where }) => {
        const antes = db.refreshTokens.length
        db.refreshTokens = db.refreshTokens.filter(r => !combinaComFiltro(r, where))
        return { count: antes - db.refreshTokens.length }
      }
    },

    // Lista de operações (todas ou nada; aqui basta esperar todas) ou função que recebe a transação.
    // No banco falso não há outra conexão: a "transação" é o próprio banco.
    $transaction: async operacoes => (typeof operacoes === 'function' ? operacoes(cliente) : Promise.all(operacoes)),
    // SELECT ... FOR UPDATE da trava do profissional: no banco falso não há o que travar
    $queryRaw: async () => [],
    $disconnect: async () => {}
  }
  return cliente
}

module.exports = { criarBancoFalso }
