// Regras da sessão no navegador (22/12)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deveRenovar, sessaoAcabou, limparSessao, guardarSessao, mensagemDoErro, SEM_CONEXAO, aoEncerrarSessao, avisarSessaoEncerrada } from './sessao.js'

const erro = (status, url = '/agendamentos', extra = {}) => ({ response: { status, data: extra.data }, config: { url, ...extra.config } })
const armazenamento = inicial => {
  const m = new Map(Object.entries(inicial))
  return { setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), tudo: () => Object.fromEntries(m) }
}

test('senha errada (401 do login) não tenta renovar a sessão', () => {
  assert.equal(deveRenovar(erro(401, '/auth/login')), false)
  assert.equal(deveRenovar(erro(401, 'auth/logout')), false)
})

test('401 num pedido comum renova, uma vez só; outros erros não', () => {
  assert.equal(deveRenovar(erro(401)), true)
  assert.equal(deveRenovar(erro(401, '/agendamentos', { config: { _retry: true } })), false)
  assert.equal(deveRenovar(erro(500)), false)
  assert.equal(deveRenovar({ message: 'Network Error', config: { url: '/agendamentos' } }), false)
})

test('a sessão só acaba quando o servidor recusa a renovação, e não por falta de rede', () => {
  for (const status of [401, 404, 422]) assert.equal(sessaoAcabou(erro(status)), true)
  for (const status of [429, 500, 503]) assert.equal(sessaoAcabou(erro(status)), false)
  assert.equal(sessaoAcabou({ message: 'Network Error' }), false)
})

test('sair da sessão mantém o tema e o tamanho da letra', () => {
  const a = armazenamento({ agendo_tema: 'escuro', agendo_tamanho_letra: '125' })
  guardarSessao(a, { accessToken: 'a', refreshToken: 'r', usuario: { id: 'u' } })
  assert.equal(a.tudo().agendo_usuario, '{"id":"u"}')
  guardarSessao(a, { accessToken: 'a2', refreshToken: 'r2' }) // renovação: o usuário continua
  assert.equal(a.tudo().agendo_usuario, '{"id":"u"}')
  limparSessao(a)
  assert.deepEqual(a.tudo(), { agendo_tema: 'escuro', agendo_tamanho_letra: '125' })
})

test('mensagem do erro: a do servidor, a do campo, a da conexão ou a padrão', () => {
  assert.equal(mensagemDoErro(erro(401, '/auth/login', { data: { error: 'Credenciais inválidas.' } }), 'x'), 'Credenciais inválidas.')
  assert.equal(mensagemDoErro(erro(422, '/auth/cadastro', { data: { errors: [{ msg: 'CPF inválido', path: 'cpf' }] } }), 'x'), 'CPF inválido')
  assert.equal(mensagemDoErro(erro(422, '/auth/login', { data: { errors: [{ msg: 'Invalid value' }] } }), 'padrão'), 'padrão')
  assert.equal(mensagemDoErro({ message: 'Network Error' }, 'x'), SEM_CONEXAO)
})

test('quem se inscreveu é avisado do fim da sessão, até se desinscrever', () => {
  let vezes = 0
  const parar = aoEncerrarSessao(() => vezes++)
  avisarSessaoEncerrada(); parar(); avisarSessaoEncerrada()
  assert.equal(vezes, 1)
})
