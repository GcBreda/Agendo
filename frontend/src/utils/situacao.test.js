// Testes de utils/situacao.js. Rodam com: npm test (dentro de frontend/)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { situacao, podeCancelar, podeRegistrarPresenca } from './situacao.js'

const agora = new Date('2026-12-07T14:30:00-03:00')
const consulta = (status, dataHora) => ({ status, dataHora })

test('situacao: nome e cores de cada situação, inclusive Faltou', () => {
  assert.equal(situacao('FALTOU').nome, 'Faltou')
  assert.equal(situacao('REALIZADO').nome, 'Realizada')
  assert.equal(situacao('CANCELADO').etiqueta, 'bg-red-50 text-red-600')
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
