// Planilha do ano para o contador (Dia 25, pedido 19): os totais do Financeiro por mês, num arquivo .csv
// que o Excel em português abre direto. Nenhum dado de paciente: só o que o resumo do servidor já traz
// (GET /api/financeiro/resumo), que é o nome e o CRP do próprio profissional e os totais por mês.
//
// Para o Excel em português: ponto e vírgula entre as colunas, vírgula nos centavos (sem ponto de milhar)
// e o BOM no começo, a marca que faz o Excel ler os acentos em UTF-8.

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const BOM = '\uFEFF'
const SEPARADOR = ';'
const FIM_DE_LINHA = '\r\n'

export const AVISO_DO_VALOR = 'Valor das sessões realizadas, pelo preço do dia em que cada uma foi marcada. ' +
  'Não é o valor recebido: o Agendô ainda não registra pagamentos.'

// 2160 → "2160,00"; "180.00" (como vem da API) → "180,00". Sem valor → ""
export function valorParaPlanilha(valor) {
  if (valor == null || valor === '') return ''
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero.toFixed(2).replace('.', ',') : ''
}

// Uma célula. Texto que começa com = + - @ ganha um ' na frente, para o Excel não o rodar como fórmula
// (injeção de fórmula); texto com ; " ou quebra de linha vai entre aspas.
export function celula(conteudo) {
  let texto = String(conteudo ?? '')
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
  if (/[;"\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`
  return texto
}

export function planilhaDoAno(resumo) {
  const { ano, profissional, meses, total } = resumo
  const linhas = [
    [`Agendô: resumo financeiro de ${ano}`],
    ['Profissional', profissional.nome, 'CRP', profissional.crp],
    ['Atenção', AVISO_DO_VALOR],
    [],
    ['Mês', 'Sessões realizadas', 'Sessões canceladas', 'Valor das sessões (R$)'],
    ...meses.map(m => [MESES[m.mes - 1], m.realizadas, m.canceladas, valorParaPlanilha(m.valor)]),
    ['Total', total.realizadas, total.canceladas, valorParaPlanilha(total.valor)],
  ]
  return BOM + linhas.map(linha => linha.map(celula).join(SEPARADOR)).join(FIM_DE_LINHA) + FIM_DE_LINHA
}

export function nomeDaPlanilha(ano) {
  return `agendo-resumo-${ano}.csv`
}
