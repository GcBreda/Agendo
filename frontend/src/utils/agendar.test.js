import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dataNoPassado, resumoDosHorarios } from './agendar.js'

test('dataNoPassado: só datas antes de hoje; o ano digitado pela metade também conta como passado', () => {
  const hoje = '2026-12-08'
  assert.equal(dataNoPassado('2026-12-07', hoje), true)
  assert.equal(dataNoPassado('0202-12-22', hoje), true) // "2026" digitado até o terceiro número
  assert.equal(dataNoPassado('2026-12-08', hoje), false) // hoje ainda pode
  assert.equal(dataNoPassado('2026-12-22', hoje), false)
  assert.equal(dataNoPassado('', hoje), false) // campo vazio não é data no passado
})

test('resumoDosHorarios: conta só os horários livres', () => {
  const livre = hora => ({ hora, disponivel: true })
  const ocupado = hora => ({ hora, disponivel: false })
  assert.equal(resumoDosHorarios([]), 'Nenhum horário livre nesta data.')
  assert.equal(resumoDosHorarios(undefined), 'Nenhum horário livre nesta data.')
  assert.equal(resumoDosHorarios([ocupado('09:00'), ocupado('10:00')]), 'Nenhum horário livre nesta data.')
  assert.equal(resumoDosHorarios([ocupado('09:00'), livre('10:00')]), '1 horário livre nesta data.')
  assert.equal(resumoDosHorarios([livre('09:00'), livre('10:00'), ocupado('11:00')]), '2 horários livres nesta data.')
})
