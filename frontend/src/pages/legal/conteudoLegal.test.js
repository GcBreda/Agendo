// Testes do texto dos Termos de Uso e da Política de Privacidade (Dia 21)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TERMOS, PRIVACIDADE, VERSAO, AVISO_RASCUNHO, partesDoTexto } from './conteudoLegal.js'

const todosOsTextos = pagina => [pagina.titulo, pagina.resumo, ...pagina.secoes.flatMap(secao =>
  [secao.titulo, ...secao.blocos.flatMap(bloco => typeof bloco === 'string' ? [bloco] : bloco.lista)])]

test('as pendências do rascunho são separadas do texto para a tela destacar', () => {
  assert.deepEqual(partesDoTexto('Controlador: [A DEFINIR: a clínica]. Base: [A CONFIRMAR com o professor].'), [
    { texto: 'Controlador: ', pendente: false },
    { texto: '[A DEFINIR: a clínica]', pendente: true },
    { texto: '. Base: ', pendente: false },
    { texto: '[A CONFIRMAR com o professor]', pendente: true },
    { texto: '.', pendente: false },
  ])
  assert.deepEqual(partesDoTexto('Sem pendência.'), [{ texto: 'Sem pendência.', pendente: false }])
})

test('o rascunho se apresenta como rascunho, sem validade para dados reais', () => {
  assert.match(VERSAO, /rascunho/)
  assert.match(AVISO_RASCUNHO, /não passou por revisão jurídica/)
  assert.match(AVISO_RASCUNHO, /dados fictícios/)
})

test('cada página tem a sua rota e seções com id único (o rodapé leva a /privacidade#contato)', () => {
  assert.equal(TERMOS.rota, '/termos')
  assert.equal(PRIVACIDADE.rota, '/privacidade')
  for (const pagina of [TERMOS, PRIVACIDADE]) {
    const ids = pagina.secoes.map(secao => secao.id)
    assert.equal(new Set(ids).size, ids.length, `${pagina.titulo}: id de seção repetido`)
    assert.ok(ids.every(id => /^[a-z-]+$/.test(id)), `${pagina.titulo}: id de seção fora do formato`)
    assert.ok(ids.includes('contato'), `${pagina.titulo}: falta a seção de contato`)
  }
})

test('a Política responde ao que o art. 9º da LGPD manda informar', () => {
  const ids = PRIVACIDADE.secoes.map(secao => secao.id)
  // controlador e contato, dados, finalidade, uso compartilhado, duração, direitos do art. 18
  for (const id of ['quem-cuida', 'dados', 'finalidade', 'compartilhamento', 'guarda', 'direitos', 'contato'])
    assert.ok(ids.includes(id), `Política de Privacidade: falta a seção ${id}`)
  const direitos = PRIVACIDADE.secoes.find(secao => secao.id === 'direitos').blocos.find(bloco => bloco.lista)
  assert.equal(direitos.lista.length, 8, 'os direitos do art. 18 (os incisos I e II juntos num item)')
  // O prazo do prontuário é o maior (20 anos) até a confirmação, como manda o CLAUDE.md
  const guarda = todosOsTextos({ ...PRIVACIDADE, secoes: PRIVACIDADE.secoes.filter(secao => secao.id === 'guarda') }).join(' ')
  assert.match(guarda, /Prontuário: 20 anos a partir do último registro/)
})

test('o que o grupo ainda não decidiu aparece como pendência, e nenhum contato de verdade entrou', () => {
  const termos = todosOsTextos(TERMOS).join('\n')
  const privacidade = todosOsTextos(PRIVACIDADE).join('\n')
  assert.match(privacidade, /Controlador, quem decide como os dados são tratados: \[A DEFINIR/)
  assert.match(privacidade, /Encarregado pelo tratamento de dados pessoais \(art\. 41 da LGPD\)[^[]*\[A DEFINIR: nome e contato\]/)
  assert.match(privacidade, /\[A CONFIRMAR com o professor ou com orientação jurídica/)
  assert.match(termos, /\[A DEFINIR: nome e contato de quem responde pelo Agendô\]/)
  // O repositório é público: e-mail e telefone só entram quando o grupo decidir quem é o contato
  for (const texto of [termos, privacidade]) {
    assert.doesNotMatch(texto, /[\w.+-]+@[\w-]+\.[\w.]+/, 'há um e-mail no texto')
    assert.doesNotMatch(texto, /\(?\d{2}\)?\s?\d{4,5}-?\d{4}/, 'há um telefone no texto')
  }
})
