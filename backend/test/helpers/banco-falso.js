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

// Grava os campos de "data" como o Prisma: campo com valor undefined NÃO muda nada (null apaga).
// Sem isso, um Object.assign gravaria undefined, e o teste passaria onde o Prisma de verdade falharia.
function atribuir(alvo, dados = {}) {
  for (const [campo, valor] of Object.entries(dados)) if (valor !== undefined) alvo[campo] = valor
  return alvo
}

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
    observacoesConsulta: [], vinculos: [], logsAcesso: [],
    ...structuredClone(inicial)
  }

  const disponibilidadesDe = (profissionalId, filtro = {}) =>
    db.disponibilidades.filter(d => d.profissionalId === profissionalId && (filtro.ativo === undefined || d.ativo === filtro.ativo))

  const acharProfissional = where =>
    db.profissionais.find(p => (where.id ? p.id === where.id : p.usuarioId === where.usuarioId)) || null

  const acharPaciente = where =>
    db.pacientes.find(p => (where.id ? p.id === where.id : p.usuarioId === where.usuarioId)) || null

  // Um registro com o "select" pedido e, se pedido, o usuário dentro (nome, telefone...), como o Prisma
  const comSelect = (registro, select) => {
    if (!registro) return null
    const saida = escolher(registro, select)
    if (select?.usuario) saida.usuario = escolher(db.usuarios.find(u => u.id === registro.usuarioId), select.usuario.select)
    return saida
  }

  // Uma consulta com o profissional, o paciente e o pagamento pedidos no "include"
  const comRelacoes = (a, include) => {
    const saida = { ...a }
    if (include.profissional) saida.profissional = relacao(db.profissionais.find(p => p.id === a.profissionalId), include.profissional)
    if (include.paciente) saida.paciente = relacao(db.pacientes.find(p => p.id === a.pacienteId), include.paciente)
    if (include.pagamento) saida.pagamento = escolher(db.pagamentos.find(p => p.id === a.pagamentoId) || null, include.pagamento.select)
    return saida
  }

  // Uma relação pedida dentro do "include" de uma consulta: com "select" vêm só os campos pedidos
  // (Dia 27: o profissional vai com id e nome); com "include", o registro inteiro e o usuário pedido
  const relacao = (registro, pedido) => {
    if (!registro) return null
    if (pedido === true) return { ...registro }
    if (pedido.select) return comSelect(registro, pedido.select)
    return {
      ...registro,
      ...(pedido.include?.usuario
        ? { usuario: escolher(db.usuarios.find(u => u.id === registro.usuarioId), pedido.include.usuario.select) }
        : {})
    }
  }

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
      findUnique: async ({ where, select }) => {
        const p = acharPaciente(where)
        return select ? comSelect(p, select) : (p && { ...p })
      },
      // Como o profissional.update: campo undefined não muda, e "usuario: { update }" grava o telefone
      update: async ({ where, data, select }) => {
        const p = acharPaciente(where)
        if (!p) throw Object.assign(new Error('Registro não encontrado'), { code: 'P2025' })
        const { usuario, ...campos } = data
        atribuir(p, campos)
        if (usuario?.update) atribuir(db.usuarios.find(u => u.id === p.usuarioId), usuario.update)
        return comSelect(p, select)
      }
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
      // Como o Prisma: campo undefined não muda nada, e "usuario: { update }" é o update aninhado
      // (o telefone mora em usuarios). Devolve com o "select" pedido, inclusive o do usuário.
      update: async ({ where, data, select }) => {
        const p = acharProfissional(where)
        if (!p) throw Object.assign(new Error('Registro não encontrado'), { code: 'P2025' })
        const { usuario, ...campos } = data
        atribuir(p, campos)
        if (usuario?.update) atribuir(db.usuarios.find(u => u.id === p.usuarioId), usuario.update)
        const saida = escolher(p, select)
        if (select?.usuario) saida.usuario = escolher(db.usuarios.find(u => u.id === p.usuarioId), select.usuario.select)
        return saida
      },
      // A lista pública do Agendar: filtro simples e "select", com o nome do usuário dentro
      findMany: async ({ where, select } = {}) => db.profissionais
        .filter(p => combina(p, where))
        .map(p => {
          const saida = escolher(p, select)
          if (select?.usuario) saida.usuario = escolher(db.usuarios.find(u => u.id === p.usuarioId), select.usuario.select)
          return saida
        })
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
      // Busca pelo id; "include" traz o paciente e o profissional da consulta. Com "select" (Dia 30:
      // a dona das observações), só os campos pedidos, e a relação com o "select" dela.
      findUnique: async ({ where, include, select }) => {
        const a = db.agendamentos.find(x => x.id === where.id)
        if (!a) return null
        if (select) {
          const escolhido = escolher(a, select)
          if (select.profissional) escolhido.profissional = relacao(db.profissionais.find(p => p.id === a.profissionalId), select.profissional)
          if (select.paciente) escolhido.paciente = relacao(db.pacientes.find(p => p.id === a.pacienteId), select.paciente)
          return escolhido
        }
        const saida = { ...a }
        if (include?.paciente) saida.paciente = { ...db.pacientes.find(p => p.id === a.pacienteId) }
        if (include?.profissional) saida.profissional = { ...db.profissionais.find(p => p.id === a.profissionalId) }
        return saida
      },
      // Gravação condicional: muda só as consultas que ainda combinam com o "where" e diz quantas
      // Uma consulta pelo id, com filtros a mais no "where" (situação e horário), como o update do
      // Prisma 5 (extendedWhereUnique). Sem o id, erro (o Prisma exige um campo único); se nada casar,
      // o erro P2025 do Prisma (registro não encontrado).
      update: async ({ where = {}, data }) => {
        if (where.id === undefined) {
          throw Object.assign(new Error('update de consulta sem o id'), { name: 'PrismaClientValidationError' })
        }
        const { dataHora, ...resto } = where
        const a = db.agendamentos.find(x => combinaComIn(x, resto) && noIntervalo(x.dataHora, dataHora))
        if (!a) throw Object.assign(new Error('Registro não encontrado'), { code: 'P2025' })
        Object.assign(a, data)
        return { ...a }
      },
      updateMany: async ({ where, data }) => {
        const alvos = db.agendamentos.filter(a => combinaComIn(a, where))
        for (const a of alvos) Object.assign(a, data)
        return { count: alvos.length }
      },
      // Dois usos: a agenda do dia (profissionalId, dataHora entre, status em, "select") e a lista de
      // consultas (pacienteId ou profissionalId, com o profissional, o paciente e o pagamento dentro,
      // da mais nova para a mais velha). Campo com valor undefined é ignorado, como em "combina".
      findMany: async ({ where = {}, select, include, orderBy } = {}) => {
        const { dataHora, status, ...iguais } = where
        let lista = db.agendamentos
          .filter(a => combina(a, iguais))
          .filter(a => noIntervalo(a.dataHora, dataHora))
          .filter(a => !status?.in || status.in.includes(a.status))
        if (orderBy?.dataHora) {
          const sentido = orderBy.dataHora === 'desc' ? -1 : 1
          lista = [...lista].sort((x, y) => sentido * (x.dataHora - y.dataHora))
        }
        if (!include) return lista.map(a => escolher(a, select))
        return lista.map(a => comRelacoes(a, include))
      },
      // Como o índice agendamentos_horario_em_aberto_key do banco: duas consultas em aberto no mesmo
      // horário do mesmo profissional dão o erro P2002 do Prisma
      create: async ({ data, include }) => {
        const novo = { id: randomUUID(), duracaoMin: 50, status: 'PENDENTE', ...data }
        const emAberto = s => s === 'PENDENTE' || s === 'CONFIRMADO'
        const repetida = emAberto(novo.status) && db.agendamentos.some(a => emAberto(a.status) &&
          a.profissionalId === novo.profissionalId && a.dataHora.getTime() === novo.dataHora.getTime())
        if (repetida) {
          throw Object.assign(new Error('Unique constraint failed (banco falso)'),
            { name: 'PrismaClientKnownRequestError', code: 'P2002' })
        }
        db.agendamentos.push(novo)
        return include ? comRelacoes(novo, include) : { ...novo }
      }
    },

    // Observações práticas da consulta (Dia 30): o bloco cifrado, uma linha por consulta
    observacaoConsulta: {
      findUnique: async ({ where }) => {
        const o = db.observacoesConsulta.find(x => x.agendamentoId === where.agendamentoId)
        return o ? { ...o } : null
      },
      upsert: async ({ where, create, update }) => {
        const o = db.observacoesConsulta.find(x => x.agendamentoId === where.agendamentoId)
        if (o) return { ...atribuir(o, { ...update, atualizadoEm: new Date() }) }
        const nova = { id: randomUUID(), chaveId: 1, ...create, atualizadoEm: new Date() }
        db.observacoesConsulta.push(nova)
        return { ...nova }
      },
      // Como o Prisma: filtro com valor undefined não filtra nada (apagaria todas)
      deleteMany: async ({ where = {} } = {}) => {
        const antes = db.observacoesConsulta.length
        db.observacoesConsulta = db.observacoesConsulta.filter(x => !combina(x, where))
        return { count: antes - db.observacoesConsulta.length }
      }
    },

    // Vínculo profissional ↔ paciente: aqui, só os sem fim (o filtro de datas é testado no PostgreSQL)
    vinculo: {
      findFirst: async ({ where }) => db.vinculos.find(v => v.profissionalId === where.profissionalId && v.pacienteId === where.pacienteId && !v.fimEm) || null,
      create: async ({ data }) => { db.vinculos.push({ id: randomUUID(), fimEm: null, ...data }) }
    },
    logAcessoProntuario: { create: async ({ data }) => { db.logsAcesso.push(data) } },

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
