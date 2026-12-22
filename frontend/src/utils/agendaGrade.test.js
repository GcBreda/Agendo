import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  emBrasilia, diaDaSemana, somarDias, semanaDe, horasDaGrade, paraBloco, organizarDia, foraDoExpediente,
  descreverPeriodo, descreverDia,
} from './agendaGrade.js'

test('emBrasilia lê a data da API (UTC) no relógio de Brasília', () => {
  assert.deepEqual(emBrasilia('2026-12-09T12:40:00.000Z'), { dia: '2026-12-09', minutos: 9 * 60 + 40, diaSemana: 3 })
  // 01:30 em UTC do dia 8 ainda é 22:30 do dia 7 em Brasília
  assert.deepEqual(emBrasilia('2026-12-08T01:30:00.000Z'), { dia: '2026-12-07', minutos: 22 * 60 + 30, diaSemana: 1 })
  assert.equal(emBrasilia('não é data'), null)
  assert.equal(emBrasilia(null), null)
})

test('dias e semanas, inclusive na virada do mês e do ano', () => {
  assert.equal(diaDaSemana('2026-12-07'), 1) // segunda
  assert.equal(somarDias('2026-12-30', 3), '2027-01-02')
  assert.equal(somarDias('2026-03-01', -1), '2026-02-28')
  assert.deepEqual(semanaDe('2026-12-09'), ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'])
  assert.deepEqual(semanaDe('2027-01-01').slice(0, 2), ['2026-12-27', '2026-12-28'])
})

test('a grade cobre o expediente e as consultas, com folga em horas cheias', () => {
  const faixas = [{ horaInicio: '08:00', horaFim: '12:00' }, { horaInicio: '13:00', horaFim: '18:00' }]
  assert.deepEqual(horasDaGrade([], faixas), { inicio: 7 * 60, fim: 19 * 60 })
  // consulta às 20:30 fora do expediente: a grade vai até 22:00
  assert.deepEqual(horasDaGrade([{ inicio: 20 * 60 + 30, fim: 21 * 60 + 20 }], faixas), { inicio: 7 * 60, fim: 22 * 60 })
  assert.deepEqual(horasDaGrade([], []), { inicio: 8 * 60, fim: 18 * 60 })
  assert.deepEqual(horasDaGrade([{ inicio: 0, fim: 50 }], []), { inicio: 0, fim: 2 * 60 })
})

test('paraBloco usa a duração da consulta e não passa da meia-noite', () => {
  const bloco = paraBloco({ id: 'a', dataHora: '2026-12-08T11:00:00.000Z', duracaoMin: 50 })
  assert.deepEqual([bloco.dia, bloco.inicio, bloco.fim], ['2026-12-08', 8 * 60, 8 * 60 + 50])
  const tarde = paraBloco({ id: 'b', dataHora: '2026-12-09T02:30:00.000Z', duracaoMin: 50 }) // 23:30
  assert.equal(tarde.fim, 24 * 60)
  assert.equal(paraBloco({ id: 'c', dataHora: 'x' }), null)
})

test('consultas sem sobreposição ocupam a largura toda', () => {
  const dia = organizarDia([
    { id: 'a', inicio: 480, fim: 530 },
    { id: 'b', inicio: 530, fim: 580 }, // começa quando a anterior termina
  ])
  assert.deepEqual(dia.map(b => [b.id, b.coluna, b.colunas]), [['a', 0, 1], ['b', 0, 1]])
})

test('consultas sobrepostas ficam lado a lado', () => {
  const dia = organizarDia([
    { id: 'a', inicio: 480, fim: 540 },
    { id: 'b', inicio: 500, fim: 560 },
    { id: 'c', inicio: 545, fim: 600 }, // encosta em b, mas a já terminou: volta para a coluna 0
    { id: 'd', inicio: 700, fim: 750 }, // outro grupo
  ])
  const por = Object.fromEntries(dia.map(b => [b.id, [b.coluna, b.colunas]]))
  assert.deepEqual(por, { a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1] })
})

test('trechos fora do expediente, inclusive o almoço', () => {
  const faixas = [{ horaInicio: '13:00', horaFim: '18:00' }, { horaInicio: '08:00', horaFim: '12:00' }]
  assert.deepEqual(foraDoExpediente(faixas, 7 * 60, 19 * 60), [
    { inicio: 420, fim: 480 }, { inicio: 720, fim: 780 }, { inicio: 1080, fim: 1140 },
  ])
  // dia sem expediente: tudo cinza
  assert.deepEqual(foraDoExpediente([], 420, 1140), [{ inicio: 420, fim: 1140 }])
})

test('nome do período e do dia, como aparece no topo da Agenda', () => {
  assert.equal(descreverPeriodo('2026-12-06', '2026-12-12'), '6 a 12 de dezembro de 2026')
  assert.equal(descreverPeriodo('2026-11-29', '2026-12-05'), '29 de novembro a 5 de dezembro de 2026')
  assert.equal(descreverPeriodo('2026-12-27', '2027-01-02'), '27 de dezembro de 2026 a 2 de janeiro de 2027')
  assert.equal(descreverDia('2026-12-08'), 'Terça-feira, 8 de dezembro de 2026')
})
