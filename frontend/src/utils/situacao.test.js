// Testes de utils/situacao.js. Rodam com: npm test (dentro de frontend/)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { situacao, podeCancelar, podeRegistrarPresenca, sessoesRealizadas, proximasConsultas } from './situacao.js'

const agora = new Date('2026-12-07T14:30:00-03:00')
const consulta = (status, dataHora) => ({ status, dataHora })

test('situacao: nome e cores de cada situação, inclusive Faltou', () => {
  assert.equal(situacao('FALTOU').nome, 'Faltou')
  assert.equal(situacao('REALIZADO').nome, 'Realizada')
  assert.equal(situacao('CANCELADO').etiqueta, 'bg-red-50 text-red-700')
  // situação desconhecida aparece como pendente, em vez de quebrar a tela
  assert.equal(situacao('OUTRA').nome, 'Pendente')
})

test('antes do horário: dá para cancelar e ainda não dá para registrar presença', () => {
  const as1450 = consulta('CONFIRMADO', '2026-12-07T14:50:00-03:00')
  assert.equal(podeCancelar(as1450, agora), true)
  assert.equal(podeRegistrarPresenca(as1450, agora), false)
})

test('depois do horário de início: não cancela mais; o profissional registra a presença', () => {
  const as1350 = consulta('PENDENTE', '2026-12-07T13:50:00-03:00')
  assert.equal(podeCancelar(as1350, agora), false)
  assert.equal(podeRegistrarPresenca(as1350, agora), true)
  // exatamente no horário de início já conta como começada
  const as1430 = consulta('CONFIRMADO', '2026-12-07T14:30:00-03:00')
  assert.equal(podeCancelar(as1430, agora), false)
  assert.equal(podeRegistrarPresenca(as1430, agora), true)
})

test('realizada, falta e cancelada são finais: nenhuma ação', () => {
  for (const status of ['REALIZADO', 'FALTOU', 'CANCELADO']) {
    for (const dataHora of ['2026-12-01T10:00:00-03:00', '2026-12-20T10:00:00-03:00']) {
      assert.equal(podeCancelar(consulta(status, dataHora), agora), false, `${status} ${dataHora}`)
      assert.equal(podeRegistrarPresenca(consulta(status, dataHora), agora), false, `${status} ${dataHora}`)
    }
  }
})

test('sem consulta ou com data inválida: nenhuma ação', () => {
  assert.equal(podeCancelar(undefined, agora), false)
  assert.equal(podeCancelar(consulta('PENDENTE', 'não é data'), agora), false)
  assert.equal(podeRegistrarPresenca(consulta('PENDENTE', 'não é data'), agora), false)
})

test('sessoesRealizadas conta só as realizadas e a última delas', () => {
  const consultas = [
    consulta('REALIZADO', '2026-11-30T16:20:00-03:00'),
    consulta('REALIZADO', '2026-11-23T16:20:00-03:00'),
    consulta('FALTOU', '2026-12-07T13:50:00-03:00'),     // falta não é sessão
    consulta('CANCELADO', '2026-12-02T10:00:00-03:00'),  // cancelada não é sessão
    consulta('CONFIRMADO', '2026-12-08T08:00:00-03:00'), // amanhã: era a "última em 08/12/2026"
  ]
  const { quantidade, ultima } = sessoesRealizadas(consultas, agora)
  assert.equal(quantidade, 2)
  assert.equal(ultima.toISOString(), new Date('2026-11-30T16:20:00-03:00').toISOString())
})

test('sessoesRealizadas sem sessão: 0 e sem data', () => {
  assert.deepEqual(sessoesRealizadas([], agora), { quantidade: 0, ultima: null })
  assert.deepEqual(sessoesRealizadas(undefined, agora), { quantidade: 0, ultima: null })
  // realizada com data no futuro (dado errado) também não conta
  assert.deepEqual(sessoesRealizadas([consulta('REALIZADO', '2026-12-20T10:00:00-03:00')], agora), { quantidade: 0, ultima: null })
})

test('proximasConsultas: só as que ainda não começaram, da mais perto para a mais longe', () => {
  // na ordem em que a API manda: da mais nova para a mais antiga
  const daApi = [
    consulta('PENDENTE',   '2026-12-18T15:30:00-03:00'),
    consulta('CONFIRMADO', '2026-12-09T09:40:00-03:00'),
    consulta('CANCELADO',  '2026-12-07T16:00:00-03:00'), // cancelada não é próxima
    consulta('CONFIRMADO', '2026-12-07T15:00:00-03:00'),
    consulta('PENDENTE',   '2026-12-07T13:00:00-03:00'), // já começou: espera o registro de presença
    consulta('REALIZADO',  '2026-12-04T10:00:00-03:00'),
  ]
  assert.deepEqual(proximasConsultas(daApi, agora).map(c => c.dataHora),
    ['2026-12-07T15:00:00-03:00', '2026-12-09T09:40:00-03:00', '2026-12-18T15:30:00-03:00'])
  assert.deepEqual(proximasConsultas(undefined, agora), [])
})

test('podeConfirmar: só a pendente, e só antes do horário', async () => {
  const { podeConfirmar } = await import('./situacao.js')
  const agora = new Date('2026-12-22T15:00:00Z')
  const c = (status, dataHora) => ({ status, dataHora })
  assert.equal(podeConfirmar(c('PENDENTE', '2026-12-22T16:00:00Z'), agora), true)
  assert.equal(podeConfirmar(c('PENDENTE', '2026-12-22T15:00:00Z'), agora), false)
  assert.equal(podeConfirmar(c('CONFIRMADO', '2026-12-22T16:00:00Z'), agora), false)
  assert.equal(podeConfirmar(c('PENDENTE', 'x'), agora), false)
})
