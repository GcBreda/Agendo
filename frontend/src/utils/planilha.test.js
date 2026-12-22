// Testes da planilha do ano para o contador (Dia 25)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planilhaDoAno, valorParaPlanilha, celula, nomeDaPlanilha } from './planilha.js'

// Resumo como o servidor devolve (GET /api/financeiro/resumo), com dados fictícios
function resumoFicticio() {
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, realizadas: 0, canceladas: 0, valor: 0 }))
  meses[0] = { mes: 1, realizadas: 12, canceladas: 1, valor: 2160 }
  meses[11] = { mes: 12, realizadas: 7, canceladas: 2, valor: 1234.5 }
  return {
    ano: 2026,
    profissional: { nome: 'Dra. Ana Melo', crp: '06/12345', valorSessao: 180 },
    meses,
    total: { realizadas: 19, canceladas: 3, valor: 3394.5 },
    dezembroAnterior: { realizadas: 0, canceladas: 0, valor: 0 },
  }
}

test('valores no formato do Excel em português: vírgula nos centavos, sem ponto de milhar', () => {
  assert.equal(valorParaPlanilha(2160), '2160,00')
  assert.equal(valorParaPlanilha(1234.5), '1234,50')
  assert.equal(valorParaPlanilha('180.00'), '180,00') // a API pode mandar o valor como texto
  assert.equal(valorParaPlanilha(0), '0,00')
  assert.equal(valorParaPlanilha(undefined), '')
  assert.equal(valorParaPlanilha('abc'), '')
})

test('célula: texto que parece fórmula não vira fórmula, e ; ou aspas vão entre aspas', () => {
  assert.equal(celula('=SOMA(A1:A9)'), "'=SOMA(A1:A9)")
  assert.equal(celula('+55 11'), "'+55 11")
  assert.equal(celula('@nome'), "'@nome")
  assert.equal(celula('Clínica; Centro'), '"Clínica; Centro"')
  assert.equal(celula('diz "oi"'), '"diz ""oi"""')
  assert.equal(celula(12), '12')
  assert.equal(celula(undefined), '')
})

test('planilha do ano: os 12 meses e o total, separados por ponto e vírgula, com o aviso do valor', () => {
  const texto = planilhaDoAno(resumoFicticio())
  assert.ok(texto.startsWith('\uFEFF'), 'falta o BOM: sem ele, o Excel troca os acentos')
  const linhas = texto.slice(1).split('\r\n')
  assert.equal(linhas.at(-1), '', 'termina com quebra de linha')
  assert.deepEqual(linhas.slice(0, 5), [
    'Agendô: resumo financeiro de 2026',
    'Profissional;Dra. Ana Melo;CRP;06/12345',
    'Atenção;Valor das sessões realizadas, pelo preço do dia em que cada uma foi marcada. Não é o valor recebido: o Agendô ainda não registra pagamentos.',
    '',
    'Mês;Sessões realizadas;Sessões canceladas;Valor das sessões (R$)',
  ])
  const meses = linhas.slice(5, 17)
  assert.equal(meses.length, 12)
  assert.equal(meses[0], 'Janeiro;12;1;2160,00')
  assert.equal(meses[2], 'Março;0;0;0,00')
  assert.equal(meses[11], 'Dezembro;7;2;1234,50')
  assert.equal(linhas[17], 'Total;19;3;3394,50')
  assert.equal(linhas.length, 19)
})

test('nenhum dado de paciente entra na planilha, nem o dezembro do ano anterior', () => {
  const resumo = resumoFicticio()
  // Se um dia o resumo trouxer mais campos, só os escolhidos entram
  resumo.paciente = { nome: 'Paciente Fictício', email: 'paciente@exemplo.test' }
  resumo.dezembroAnterior = { realizadas: 99, canceladas: 99, valor: 99999 }
  const texto = planilhaDoAno(resumo)
  assert.doesNotMatch(texto, /Paciente Fictício|@/)
  assert.doesNotMatch(texto, /99999/)
})

test('o nome do arquivo tem o ano', () => {
  assert.equal(nomeDaPlanilha(2026), 'agendo-resumo-2026.csv')
})

test('o Financeiro baixa a planilha montada aqui, com os valores mesmo escondidos na tela', () => {
  const codigo = readFileSync(new URL('../pages/profissional/FinanceiroPage.jsx', import.meta.url), 'utf8')
  assert.match(codigo, /new Blob\(\[planilhaDoAno\(resumo\)\], \{ type: 'text\/csv;charset=utf-8' \}\)/)
  assert.match(codigo, /link\.download = nomeDaPlanilha\(resumo\.ano\)/)
  assert.match(codigo, /onClick=\{baixarPlanilha\}/)
  // A planilha não depende do botão de esconder: planilhaDoAno não recebe "escondido"
  assert.doesNotMatch(codigo, /planilhaDoAno\([^)]*escondido/)
})
