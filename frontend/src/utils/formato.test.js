import { test } from 'node:test'
import assert from 'node:assert/strict'
import { primeiroNome, diasAte, quando, formatarReais } from './formato.js'

test('primeiroNome pula Dr. e Dra.', () => {
  assert.equal(primeiroNome('Dra. Ana Melo'), 'Ana')
  assert.equal(primeiroNome('Dr. Rafael Teixeira'), 'Rafael')
  assert.equal(primeiroNome('dra ana souza'), 'ana')
})

test('primeiroNome com nomes comuns, espaços sobrando e vazio', () => {
  assert.equal(primeiroNome('Fernanda Lima'), 'Fernanda')
  assert.equal(primeiroNome('  Fernanda   Lima  '), 'Fernanda')
  assert.equal(primeiroNome('Drauzio Varella'), 'Drauzio') // começa com "Dr", mas é nome
  assert.equal(primeiroNome('Dra.'), '')
  assert.equal(primeiroNome(''), '')
  assert.equal(primeiroNome(undefined), '')
  assert.equal(primeiroNome(null), '')
})

// Segunda-feira, 7 de dezembro de 2026, 1h da manhã em Brasília
const agora = new Date('2026-12-07T01:00:00-03:00')

test('quando conta dias do calendário, e não horas', () => {
  // Era "em 3 dias" na tela, porque a conta arredondava 2 dias e 8 horas para cima
  assert.equal(quando('2026-12-09T09:40:00-03:00', agora), 'em 2 dias')
  assert.equal(quando('2026-12-07T23:59:00-03:00', agora), 'hoje')
  assert.equal(quando('2026-12-08T00:10:00-03:00', agora), 'amanhã')
})

test('quando aceita a data no formato que a API devolve (UTC, com Z)', () => {
  assert.equal(quando('2026-12-09T12:40:00.000Z', agora), 'em 2 dias') // 09:40 em Brasília
})

test('quando usa o calendário de Brasília, e não o de UTC', () => {
  const noite = new Date('2026-12-07T22:30:00-03:00') // em UTC já é dia 8
  assert.equal(quando('2026-12-08T08:00:00-03:00', noite), 'amanhã')
  assert.equal(quando('2026-12-07T23:00:00-03:00', noite), 'hoje')
})

test('quando também fala do passado', () => {
  assert.equal(quando('2026-12-06T10:00:00-03:00', agora), 'ontem')
  assert.equal(quando('2026-12-04T10:00:00-03:00', agora), 'há 3 dias')
})

test('data que falta ou é inválida não quebra a tela', () => {
  assert.equal(quando('não é data', agora), '')
  assert.equal(quando(undefined, agora), '')
  assert.equal(diasAte(null, agora), null)
})

test('formatarReais escreve o valor em reais, com vírgula', () => {
  // o Intl põe um espaço que não quebra a linha (\u00a0) entre "R$" e o número
  assert.equal(formatarReais(160), 'R$\u00a0160,00')
  assert.equal(formatarReais('180.5'), 'R$\u00a0180,50')
  assert.equal(formatarReais(null), '')
  assert.equal(formatarReais('abc'), '')
})
