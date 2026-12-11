// Testes da aba Testes (utils/testesVisuais.js): o que a grade mostra, as setas da janela grande,
// o contraste e, principalmente, se cada print que a tela pede existe (nenhuma imagem quebrada no site).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  TESTES, TELAS_DO_FUNDO, CORES_DO_FUNDO, CINZA_DO_TEXTO,
  caminhoDoPrint, itensDaGrade, darAVolta, contraste, descreverContraste,
} from './testesVisuais.js'

// Os caminhos dos prints começam com "/", a partir da pasta public do frontend
const PUBLIC = fileURLToPath(new URL('../../public', import.meta.url))

test('modo tela: uma tela nas nove cores; modo cor: uma cor nas vinte telas', () => {
  const porTela = itensDaGrade('tela', 'prof-agenda', 'menta')
  assert.equal(porTela.length, 9)
  assert.ok(porTela.every(item => item.tela.id === 'prof-agenda'))
  assert.deepEqual(porTela.map(item => item.cor.id), CORES_DO_FUNDO.map(c => c.id))

  const porCor = itensDaGrade('cor', 'prof-agenda', 'menta')
  assert.equal(porCor.length, 20)
  assert.ok(porCor.every(item => item.cor.id === 'menta'))
})

test('id que não existe cai na primeira tela e na primeira cor, sem print quebrado', () => {
  assert.equal(itensDaGrade('tela', 'nao-existe', 'menta')[0].tela.id, 'inicial')
  assert.equal(itensDaGrade('cor', 'login', 'nao-existe')[0].cor.id, 'atual')
})

test('as setas da janela grande dão a volta na lista', () => {
  assert.equal(darAVolta(8, 1, 9), 0)
  assert.equal(darAVolta(0, -1, 9), 8)
  assert.equal(darAVolta(3, 1, 9), 4)
  assert.equal(darAVolta(0, 1, 0), 0)
})

test('contraste pela fórmula da WCAG, com o aviso abaixo de 4,5:1', () => {
  assert.equal(contraste('#FFFFFF', '#000000').toFixed(1), '21.0')
  assert.equal(contraste(CINZA_DO_TEXTO, '#F9FAFB').toFixed(2), '4.63') // fundo atual
  assert.equal(contraste('#FEEAED', CINZA_DO_TEXTO).toFixed(2), '4.19') // a ordem não importa
  assert.deepEqual(descreverContraste(4.19), { baixo: true, texto: '4,2:1, abaixo de 4,5' })
  assert.deepEqual(descreverContraste(4.63), { baixo: false, texto: '4,6:1' })
})

test('cada print da grade e a capa existem em public/testes-visuais', () => {
  const faltando = []
  for (const aparelho of ['computador', 'celular']) {
    for (const tela of TELAS_DO_FUNDO) {
      for (const cor of CORES_DO_FUNDO) {
        const caminho = caminhoDoPrint(aparelho, tela.id, cor.id)
        if (!existsSync(PUBLIC + caminho)) faltando.push(caminho)
      }
    }
  }
  for (const teste of TESTES) if (!existsSync(PUBLIC + teste.capa)) faltando.push(teste.capa)
  assert.deepEqual(faltando, [])
})

test('cores com código hex válido e ids sem repetir', () => {
  assert.ok(CORES_DO_FUNDO.every(c => /^#[0-9A-F]{6}$/.test(c.hex)))
  assert.equal(new Set(CORES_DO_FUNDO.map(c => c.id)).size, CORES_DO_FUNDO.length)
  assert.equal(new Set(TELAS_DO_FUNDO.map(t => t.id)).size, TELAS_DO_FUNDO.length)
})
