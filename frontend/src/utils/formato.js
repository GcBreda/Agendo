// Textos das telas que dependem do nome da pessoa, da data ou de um valor em reais.
//
// As datas são comparadas no calendário de Brasília, e não no fuso do computador:
// assim "amanhã" é amanhã para quem está no Brasil, mesmo num navegador ou num CI em UTC.

const FUSO = 'America/Sao_Paulo'
const TITULOS = new Set(['dr', 'dr.', 'dra', 'dra.'])
const UM_DIA_MS = 24 * 60 * 60 * 1000

// "Dra. Ana Melo" → "Ana"; "Fernanda Lima" → "Fernanda"; sem nome → ""
export function primeiroNome(nomeCompleto) {
  const partes = String(nomeCompleto ?? '').trim().split(/\s+/)
  return partes.find(parte => parte && !TITULOS.has(parte.toLowerCase())) ?? ''
}

// Dia do calendário de Brasília, no formato "2026-12-09"
function diaEmBrasilia(instante) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(instante)
}

// Quantos dias de calendário separam hoje da data: 0 = hoje, 1 = amanhã, -1 = ontem.
// Devolve null quando a data não existe ou não é válida.
export function diasAte(dataHora, agora = new Date()) {
  if (dataHora == null) return null
  const alvo = new Date(dataHora)
  if (Number.isNaN(alvo.getTime())) return null
  const inicioDoDia = instante => Date.parse(`${diaEmBrasilia(instante)}T00:00:00Z`)
  return Math.round((inicioDoDia(alvo) - inicioDoDia(agora)) / UM_DIA_MS)
}

// "hoje", "amanhã", "em 2 dias", "ontem" ou "há 3 dias"
export function quando(dataHora, agora = new Date()) {
  const dias = diasAte(dataHora, agora)
  if (dias === null) return ''
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'amanhã'
  if (dias === -1) return 'ontem'
  return dias > 1 ? `em ${dias} dias` : `há ${-dias} dias`
}

const HORA = new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' })

// "Bom dia, Ana!" das 5h às 11h59, "Boa tarde" das 12h às 17h59 e "Boa noite" no resto,
// pelo relógio de Brasília. Sem nome, só "Boa tarde!"
export function saudacao(nomeCompleto, agora = new Date()) {
  const hora = Number(HORA.formatToParts(agora).find(parte => parte.type === 'hour').value)
  const periodo = hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite'
  const nome = primeiroNome(nomeCompleto)
  return nome ? `${periodo}, ${nome}!` : `${periodo}!`
}

// "amanhã" → "Amanhã". Só a primeira letra: a classe "capitalize" do CSS põe maiúscula
// em todas as palavras e escrevia "Quarta-Feira, 09 De Dezembro De 2026".
export function primeiraMaiuscula(texto) {
  const t = String(texto ?? '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const POR_EXTENSO = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
})

// Data da API → "Quarta-feira, 9 de dezembro de 2026", no calendário de Brasília. Data inválida → ""
export function dataPorExtenso(dataHora) {
  const data = new Date(dataHora)
  if (dataHora == null || Number.isNaN(data.getTime())) return ''
  return primeiraMaiuscula(POR_EXTENSO.format(data))
}

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// 160 → "R$ 160,00". O valor pode vir da API como texto ("180.00"). Sem valor → ""
export function formatarReais(valor) {
  if (valor == null || valor === '') return ''
  const numero = Number(valor)
  return Number.isFinite(numero) ? REAIS.format(numero) : ''
}

// Nome de cada tipo de sessão nas telas. O banco guarda o código (enum TipoSessao).
// Código desconhecido aparece como veio, para não sumir da tela.
export const TIPOS_SESSAO = {
  AVALIACAO_INICIAL: 'Avaliação inicial',
  ACOMPANHAMENTO:    'Acompanhamento',
  TCC:               'TCC',
  PSICANALISE:       'Psicanálise',
}

export function nomeDoTipo(codigo) {
  if (codigo == null || codigo === '') return ''
  return TIPOS_SESSAO[codigo] ?? String(codigo)
}

const HORA_E_MINUTO = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' })
const DIA_E_MES = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' })
const DIA_DA_SEMANA = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: '2-digit' })

function dataValida(dataHora) {
  if (dataHora == null) return null
  const data = new Date(dataHora)
  return Number.isNaN(data.getTime()) ? null : data
}

// Data da API → "14:00", no relógio de Brasília (e não no do computador). Data inválida → ""
export function horaEmBrasilia(dataHora) {
  const data = dataValida(dataHora)
  return data ? HORA_E_MINUTO.format(data) : ''
}

// Data da API → "19/12", no calendário de Brasília. Data inválida → ""
export function diaEMes(dataHora) {
  const data = dataValida(dataHora)
  return data ? DIA_E_MES.format(data) : ''
}

// "Hoje, às 14:00", "Amanhã, às 09:00" ou "Sábado, 19/12, às 14:00", pelo calendário de Brasília.
// É o destaque da próxima consulta na Visão geral (Dia 23). Data inválida → ""
export function diaEHora(dataHora, agora = new Date()) {
  const data = dataValida(dataHora)
  if (!data) return ''
  const dias = diasAte(data, agora)
  const hora = HORA_E_MINUTO.format(data)
  if (dias === 0) return `Hoje, às ${hora}`
  if (dias === 1) return `Amanhã, às ${hora}`
  return `${primeiraMaiuscula(DIA_DA_SEMANA.format(data))}, às ${hora}`
}
