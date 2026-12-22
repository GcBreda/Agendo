// backend/test/entradas.test.js
// Tipos certos nas entradas. O que não é texto (objeto, lista, número) recebe 422, nunca erro 500:
// na varredura de 08/12, senha como número no login, profissional sem CRP, telefone como objeto,
// profissionalId como objeto e observações como objeto derrubavam a rota com erro 500.
// E o servidor não aceita mais pagamentoId vindo do site: toda consulta nasce Pendente.
// Dia 16 (revisão do PR #3, item 1): e-mail numa lista (vazia ou não) e opcionais com false ou 0
// ainda davam erro 500 no login, no recuperar senha, no cadastro e ao marcar consulta. Opcional em
// branco ("" ou null) continua aceito e é gravado como null.
//
// Roda sem PostgreSQL: usa o banco falso em memória (helpers/banco-falso.js). Dados fictícios.

process.env.JWT_SECRET ||= 'segredo-ficticio-so-para-teste'

const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')
const { criarBancoFalso } = require('./helpers/banco-falso')
const { proximo } = require('./helpers/datas')

const SENHA = 'senha-ficticia-123'
const segunda = proximo(1)
const profissionalId = randomUUID()
const banco = criarBancoFalso({
  usuarios: [
    { id: 'u-pac', perfil: 'PACIENTE', nome: 'Paciente Entradas', email: 'paciente.entradas@exemplo.test',
      cpf: '111.111.111-11', senhaHash: bcrypt.hashSync(SENHA, 4) },
    { id: 'u-pro', perfil: 'PROFISSIONAL', nome: 'Dra. Entradas', email: 'dra.entradas@exemplo.test',
      cpf: '222.222.222-22', senhaHash: bcrypt.hashSync(SENHA, 4) }
  ],
  pacientes: [{ id: 'pac-1', usuarioId: 'u-pac' }],
  profissionais: [{ id: profissionalId, usuarioId: 'u-pro', duracaoPadrao: 50, intervaloMin: 10, valorSessao: 160, ativo: true }],
  disponibilidades: [{ id: 'd1', profissionalId, diaSemana: 'SEGUNDA', horaInicio: '08:00', horaFim: '18:00', ativo: true }]
})
globalThis.prisma = banco // src/prisma/client.js usa este banco no lugar do PostgreSQL

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { subirApp, encerrarConexoes } = require('./helpers/ambiente')

const tokenPaciente = jwt.sign({ id: 'u-pac' }, process.env.JWT_SECRET)

describe('entradas com o tipo errado recebem 422, nunca 500', () => {
  let servidor
  const pedir = (caminho, { corpo, token, metodo } = {}) => fetch(`${servidor.url}/api${caminho}`, {
    method: metodo || (corpo ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined
  })
  // Status e mensagens da resposta de validação
  const resultado = async res => {
    const corpo = await res.json().catch(() => ({}))
    return { status: res.status, mensagens: (corpo.errors || []).map(e => e.msg), corpo }
  }

  before(async () => { servidor = await subirApp(app) })
  after(async () => {
    await servidor.fechar()
    await encerrarConexoes()
  })

  describe('login', () => {
    test('senha como número ou objeto: 422', async () => {
      for (const senha of [12345678, { a: 1 }, ['senha-ficticia-123']]) {
        const res = await pedir('/auth/login', { corpo: { email: 'paciente.entradas@exemplo.test', senha } })
        assert.equal(res.status, 422, `senha ${JSON.stringify(senha)}`)
      }
    })

    test('a resposta 422 não repete o que foi enviado (seria a senha)', async () => {
      const { corpo } = await resultado(await pedir('/auth/login', { corpo: { email: 'paciente.entradas@exemplo.test', senha: 98765432 } }))
      assert.equal(JSON.stringify(corpo).includes('98765432'), false)
      for (const erro of corpo.errors) assert.equal('value' in erro, false)
    })

    test('e-mail numa lista (vazia ou com um e-mail) ou objeto: 422 (a lista dava erro 500)', async () => {
      for (const email of [[], ['paciente.entradas@exemplo.test'], { contains: '' }]) {
        const res = await pedir('/auth/login', { corpo: { email, senha: SENHA } })
        assert.equal(res.status, 422, `email ${JSON.stringify(email)}`)
      }
    })

    test('login certo continua funcionando', async () => {
      const res = await pedir('/auth/login', { corpo: { email: 'paciente.entradas@exemplo.test', senha: SENHA } })
      assert.equal(res.status, 200)
    })
  })

  describe('recuperar senha', () => {
    test('e-mail numa lista (vazia ou com um e-mail): 422 (dava erro 500)', async () => {
      for (const email of [[], ['paciente.entradas@exemplo.test']]) {
        const res = await pedir('/auth/recuperar-senha', { corpo: { email } })
        assert.equal(res.status, 422, `email ${JSON.stringify(email)}`)
      }
    })

    test('pedido certo: 200, com a mesma resposta exista ou não o e-mail', async () => {
      const existe = await pedir('/auth/recuperar-senha', { corpo: { email: 'paciente.entradas@exemplo.test' } })
      const naoExiste = await pedir('/auth/recuperar-senha', { corpo: { email: 'ninguem@exemplo.test' } })
      assert.equal(existe.status, 200)
      assert.equal(naoExiste.status, 200)
      assert.deepEqual(await existe.json(), await naoExiste.json())
    })
  })

  describe('cadastro', () => {
    let n = 0
    // Um cadastro fictício novo a cada chamada (e-mail e CPF diferentes)
    const novo = (extra = {}) => {
      n++
      const d = String(n).padStart(2, '0')
      return { nome: `Pessoa Fictícia ${n}`, email: `cadastro${n}@exemplo.test`, cpf: `333.333.3${d}-${d}`,
               senha: 'senha-ficticia-456', perfil: 'PACIENTE', ...extra }
    }

    test('profissional sem CRP e sem especialidade: 422 com as duas mensagens', async () => {
      const r = await resultado(await pedir('/auth/cadastro', { corpo: novo({ perfil: 'PROFISSIONAL' }) }))
      assert.equal(r.status, 422)
      assert.ok(r.mensagens.includes('CRP é obrigatório'))
      assert.ok(r.mensagens.includes('Especialidade inválida'))
    })

    test('profissional com especialidade fora da lista: 422', async () => {
      const r = await resultado(await pedir('/auth/cadastro', {
        corpo: novo({ perfil: 'PROFISSIONAL', crp: '06/000001', especialidade: 'ASTROLOGIA' }) }))
      assert.equal(r.status, 422)
      assert.deepEqual(r.mensagens, ['Especialidade inválida'])
    })

    test('campos com tipo errado: 422', async () => {
      const casos = [
        [{ telefone: { a: 1 } }, 'Telefone inválido'],
        [{ planoSaude: ['Plano Fictício'] }, 'Plano de saúde inválido'],
        [{ dataNascimento: '2000-02-30' }, 'Data de nascimento inválida'],
        [{ senha: { a: 1 } }, 'Senha inválida'],
        [{ nome: { a: 1 } }, 'Nome obrigatório'],
        [{ perfil: ['PACIENTE'] }, 'Perfil inválido']
      ]
      for (const [extra, mensagem] of casos) {
        const r = await resultado(await pedir('/auth/cadastro', { corpo: novo(extra) }))
        assert.equal(r.status, 422, JSON.stringify(extra))
        assert.ok(r.mensagens.includes(mensagem), `${JSON.stringify(extra)}: ${r.mensagens}`)
      }
    })

    test('e-mail numa lista: 422 (dava erro 500)', async () => {
      for (const email of [['lista.ficticia@exemplo.test'], []]) {
        const r = await resultado(await pedir('/auth/cadastro', { corpo: novo({ email }) }))
        assert.equal(r.status, 422, JSON.stringify(email))
        assert.deepEqual(r.mensagens, ['E-mail inválido'])
      }
    })

    test('opcionais com false, 0, true ou número: 422 (antes, telefone false dava erro 500 e plano false era gravado calado)', async () => {
      const campos = [
        ['telefone', 'Telefone inválido'],
        ['planoSaude', 'Plano de saúde inválido'],
        ['dataNascimento', 'Data de nascimento inválida']
      ]
      for (const [campo, mensagem] of campos) {
        for (const valor of [false, 0, true, 15]) {
          const r = await resultado(await pedir('/auth/cadastro', { corpo: novo({ [campo]: valor }) }))
          assert.equal(r.status, 422, `${campo}: ${JSON.stringify(valor)}`)
          assert.deepEqual(r.mensagens, [mensagem], `${campo}: ${JSON.stringify(valor)}`)
        }
      }
    })

    test('opcionais em branco ("" ou null): 201, gravados como null', async () => {
      for (const branco of ['', null]) {
        const res = await pedir('/auth/cadastro', { corpo: novo({ telefone: branco, planoSaude: branco, dataNascimento: branco }) })
        assert.equal(res.status, 201, JSON.stringify(branco))
        const { usuario } = await res.json()
        assert.equal(banco._dados.usuarios.find(u => u.id === usuario.id).telefone, null)
        const paciente = banco._dados.pacientes.find(p => p.usuarioId === usuario.id)
        assert.equal(paciente.planoSaude, null)
        assert.equal(paciente.dataNascimento, null)
      }
    })

    test('paciente válido, com ou sem os opcionais: 201', async () => {
      assert.equal((await pedir('/auth/cadastro', { corpo: novo() })).status, 201)
      const comTudo = novo({ telefone: '(15) 90000-0000', planoSaude: 'Plano Fictício', dataNascimento: '1990-05-17' })
      assert.equal((await pedir('/auth/cadastro', { corpo: comTudo })).status, 201)
      // campos do profissional não são exigidos do paciente
      const telefoneVazio = novo({ telefone: '' })
      assert.equal((await pedir('/auth/cadastro', { corpo: telefoneVazio })).status, 201)
    })

    test('profissional válido: 201, com a especialidade gravada', async () => {
      const corpo = novo({ perfil: 'PROFISSIONAL', crp: '06/000002', especialidade: 'TCC' })
      const res = await pedir('/auth/cadastro', { corpo })
      assert.equal(res.status, 201)
      const { usuario } = await res.json()
      const profissional = banco._dados.profissionais.find(p => p.usuarioId === usuario.id)
      assert.equal(profissional.crp, '06/000002')
      assert.equal(profissional.especialidade, 'TCC')
    })
  })

  describe('horários livres', () => {
    test('profissionalId como objeto ou repetido: 422', async () => {
      for (const busca of [
        `profissionalId[not]=x&data=${segunda}`,
        `profissionalId=${profissionalId}&profissionalId=${profissionalId}&data=${segunda}`,
        `profissionalId=${profissionalId}&data=${segunda}&data=${segunda}`
      ]) {
        const res = await pedir(`/agendamentos/disponiveis?${busca}`, { token: tokenPaciente })
        assert.equal(res.status, 422, busca)
      }
    })

    test('pedido certo: 200', async () => {
      const res = await pedir(`/agendamentos/disponiveis?profissionalId=${profissionalId}&data=${segunda}`, { token: tokenPaciente })
      assert.equal(res.status, 200)
    })
  })

  describe('marcar consulta', () => {
    const consulta = (hora, extra = {}) =>
      ({ profissionalId, dataHora: `${segunda}T${hora}:00`, tipoSessao: 'ACOMPANHAMENTO', ...extra })
    const marcar = corpo => pedir('/agendamentos', { corpo, token: tokenPaciente })

    test('observações como objeto ou longas demais: 422', async () => {
      assert.equal((await marcar(consulta('08:00', { observacoes: { a: 1 } }))).status, 422)
      assert.equal((await marcar(consulta('08:00', { observacoes: 'x'.repeat(1001) }))).status, 422)
    })

    test('observações false ou 0: 422 (dava erro 500)', async () => {
      for (const observacoes of [false, 0]) {
        const r = await resultado(await marcar(consulta('08:00', { observacoes })))
        assert.equal(r.status, 422, JSON.stringify(observacoes))
        assert.deepEqual(r.mensagens, ['Observações inválidas'])
      }
    })

    test('observações em branco ("" ou null): 201, gravadas como null', async () => {
      for (const [hora, observacoes] of [['11:00', ''], ['13:00', null]]) {
        const res = await marcar(consulta(hora, { observacoes }))
        assert.equal(res.status, 201, JSON.stringify(observacoes))
        const { agendamento } = await res.json()
        assert.equal(banco._dados.agendamentos.find(a => a.id === agendamento.id).observacoes, null)
      }
    })

    test('profissional, horário ou tipo como lista: 422', async () => {
      assert.equal((await marcar(consulta('08:00', { profissionalId: [profissionalId] }))).status, 422)
      assert.equal((await marcar(consulta('08:00', { dataHora: [`${segunda}T08:00:00`] }))).status, 422)
      assert.equal((await marcar(consulta('08:00', { tipoSessao: ['ACOMPANHAMENTO'] }))).status, 422)
    })

    test('pagamentoId enviado pelo site é ignorado: a consulta nasce Pendente, sem pagamento', async () => {
      const res = await marcar(consulta('09:00', { pagamentoId: randomUUID() }))
      assert.equal(res.status, 201)
      const { agendamento } = await res.json()
      const noBanco = banco._dados.agendamentos.find(a => a.id === agendamento.id)
      assert.equal(noBanco.status, 'PENDENTE')
      assert.equal(noBanco.pagamentoId, null)
    })

    test('observações em texto: 201 e gravadas', async () => {
      const res = await marcar(consulta('10:00', { observacoes: 'Primeira vez na clínica (texto fictício).' }))
      assert.equal(res.status, 201)
      const { agendamento } = await res.json()
      assert.equal(banco._dados.agendamentos.find(a => a.id === agendamento.id).observacoes, 'Primeira vez na clínica (texto fictício).')
    })
  })
})
