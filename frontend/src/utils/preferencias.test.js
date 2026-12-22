// Testes das preferências de tela guardadas no navegador (Dia 24)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { valoresEscondidos, guardarValoresEscondidos } from './preferencias.js'

function armazenamentoFalso() {
  const dados = new Map()
  return {
    getItem: chave => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: chave => dados.delete(chave),
    dados,
  }
}

test('a escolha de esconder os valores fica guardada e volta ao recarregar', () => {
  const armazenamento = armazenamentoFalso()
  assert.equal(valoresEscondidos(armazenamento), false, 'sem escolha, os valores aparecem')
  guardarValoresEscondidos(true, armazenamento)
  assert.equal(valoresEscondidos(armazenamento), true)
  assert.deepEqual([...armazenamento.dados], [['agendo_valores_escondidos', '1']], 'guarda só a escolha, nenhum valor')
  guardarValoresEscondidos(false, armazenamento)
  assert.equal(valoresEscondidos(armazenamento), false)
  assert.equal(armazenamento.dados.size, 0, 'mostrar de novo apaga a escolha')
})

test('sem armazenamento (modo privado, cheio ou bloqueado), a tela não quebra', () => {
  const quebrado = { getItem() { throw new Error('bloqueado') }, setItem() { throw new Error('cheio') }, removeItem() { throw new Error('bloqueado') } }
  assert.equal(valoresEscondidos(quebrado), false)
  assert.doesNotThrow(() => guardarValoresEscondidos(true, quebrado))
  assert.doesNotThrow(() => guardarValoresEscondidos(false, quebrado))
  assert.equal(valoresEscondidos(undefined), false)
})

test('no Financeiro, todo valor em reais da tela passa pelo dinheiro(), que esconde quando pedido', () => {
  const codigo = readFileSync(new URL('../pages/profissional/FinanceiroPage.jsx', import.meta.url), 'utf8')
  // formatarMoeda só é chamado dentro de dinheiro(): um valor novo escrito direto não obedeceria ao botão
  assert.equal((codigo.match(/formatarMoeda\(/g) || []).length, 1)
  assert.match(codigo, /function dinheiro\(valor, escondido\) \{\n  if \(!escondido\) return formatarMoeda\(valor\)/)
  assert.match(codigo, /<span aria-hidden="true">R\$ •••<\/span><span className="sr-only">valor escondido<\/span>/)
  // O botão muda de nome ("Esconder valores" / "Mostrar valores") e guarda a escolha
  assert.match(codigo, /\{escondido \? 'Mostrar valores' : 'Esconder valores'\}/)
  assert.match(codigo, /guardarValoresEscondidos\(novo\)/)
  assert.match(codigo, /useState\(\(\) => valoresEscondidos\(\)\)/)
})
