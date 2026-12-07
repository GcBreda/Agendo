// Contas da grade de horários da Agenda (visão parecida com a do Google Agenda).
//
// Tudo é calculado no relógio de Brasília, e não no fuso do computador: uma consulta das 09:40
// aparece às 09:40 mesmo que o navegador, ou o CI, esteja em outro fuso.
// Os dias circulam como texto "AAAA-MM-DD"; as horas, como minutos desde a meia-noite (09:40 = 580).

import { paraMinutos, paraHora } from './agenda.js'

export { paraHora }

const FUSO = 'America/Sao_Paulo'
const UM_DIA_MS = 24 * 60 * 60 * 1000
const SEMANA_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
})

// Um instante (data da API, Date ou número) no relógio de Brasília:
// { dia: '2026-12-09', minutos: 580, diaSemana: 3 }. Devolve null se a data não for válida.
export function emBrasilia(instante) {
  const data = instante instanceof Date ? instante : new Date(instante)
  if (instante == null || Number.isNaN(data.getTime())) return null
  const p = Object.fromEntries(partes.formatToParts(data).map(({ type, value }) => [type, value]))
  return {
    dia: `${p.year}-${p.month}-${p.day}`,
    minutos: Number(p.hour) * 60 + Number(p.minute),
    diaSemana: SEMANA_EN.indexOf(p.weekday),
  }
}

// '2026-12-09' → dia da semana (0 = domingo ... 6 = sábado)
export function diaDaSemana(dia) {
  return new Date(`${dia}T12:00:00Z`).getUTCDay()
}

// '2026-12-30' + 3 → '2027-01-02'
export function somarDias(dia, quantidade) {
  return new Date(Date.parse(`${dia}T12:00:00Z`) + quantidade * UM_DIA_MS).toISOString().slice(0, 10)
}

// Os 7 dias, de domingo a sábado, da semana que contém o dia
export function semanaDe(dia) {
  const domingo = somarDias(dia, -diaDaSemana(dia))
  return Array.from({ length: 7 }, (_, i) => somarDias(domingo, i))
}

// Primeira e última hora da grade. Cobre o horário de trabalho e todas as consultas,
// em horas cheias e com pelo menos meia hora de folga antes e depois. Sem nada para mostrar: 08:00 às 18:00.
export function horasDaGrade(consultas, faixas) {
  const inicios = [...faixas.map(f => paraMinutos(f.horaInicio)), ...consultas.map(c => c.inicio)]
  const fins = [...faixas.map(f => paraMinutos(f.horaFim)), ...consultas.map(c => c.fim)]
  if (inicios.length === 0) return { inicio: 8 * 60, fim: 18 * 60 }
  const inicio = Math.max(0, Math.floor((Math.min(...inicios) - 30) / 60) * 60)
  const fim = Math.min(24 * 60, Math.ceil((Math.max(...fins) + 30) / 60) * 60)
  return { inicio, fim }
}

// Uma consulta da API vira um bloco da grade: { ...consulta, dia, inicio, fim } (em minutos).
// Consulta que passa da meia-noite termina às 24:00 do dia em que começou.
export function paraBloco(consulta) {
  const quando = emBrasilia(consulta.dataHora)
  if (!quando) return null
  const duracao = Number(consulta.duracaoMin) > 0 ? Number(consulta.duracaoMin) : 50
  return { ...consulta, dia: quando.dia, inicio: quando.minutos, fim: Math.min(quando.minutos + duracao, 24 * 60) }
}

// Consultas de um mesmo dia que se sobrepõem ficam lado a lado, como no Google Agenda.
// Cada bloco ganha "coluna" (a sua posição, a partir de 0) e "colunas" (quantas dividem o espaço).
// Uma consulta que começa exatamente quando a outra termina não conta como sobreposição.
export function organizarDia(blocos) {
  const ordenados = [...blocos].sort((a, b) => a.inicio - b.inicio || b.fim - a.fim)
  const resultado = []
  let grupo = []
  let fimDoGrupo = -1

  const fecharGrupo = () => {
    const colunas = Math.max(0, ...grupo.map(b => b.coluna + 1))
    grupo.forEach(b => resultado.push({ ...b, colunas }))
    grupo = []
  }

  for (const bloco of ordenados) {
    if (grupo.length && bloco.inicio >= fimDoGrupo) fecharGrupo()
    const ocupadas = grupo.filter(b => b.fim > bloco.inicio).map(b => b.coluna)
    let coluna = 0
    while (ocupadas.includes(coluna)) coluna++
    grupo.push({ ...bloco, coluna })
    fimDoGrupo = grupo.length === 1 ? bloco.fim : Math.max(fimDoGrupo, bloco.fim)
  }
  if (grupo.length) fecharGrupo()
  return resultado
}

// Trechos do dia fora do horário de trabalho, para a grade pintar de cinza.
// faixas = as faixas daquele dia da semana; devolve [{ inicio, fim }] dentro de [inicioGrade, fimGrade].
export function foraDoExpediente(faixas, inicioGrade, fimGrade) {
  const trabalho = faixas
    .map(f => ({ inicio: paraMinutos(f.horaInicio), fim: paraMinutos(f.horaFim) }))
    .sort((a, b) => a.inicio - b.inicio)
  const fora = []
  let cursor = inicioGrade
  for (const t of trabalho) {
    if (t.inicio > cursor) fora.push({ inicio: cursor, fim: Math.min(t.inicio, fimGrade) })
    cursor = Math.max(cursor, t.fim)
  }
  if (cursor < fimGrade) fora.push({ inicio: cursor, fim: fimGrade })
  return fora.filter(t => t.fim > t.inicio)
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const NOMES_DOS_DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']

// '2026-12-06' e '2026-12-12' → '6 a 12 de dezembro de 2026'
export function descreverPeriodo(primeiro, ultimo) {
  const [a1, m1, d1] = primeiro.split('-').map(Number)
  const [a2, m2, d2] = ultimo.split('-').map(Number)
  if (a1 !== a2) return `${d1} de ${MESES[m1 - 1]} de ${a1} a ${d2} de ${MESES[m2 - 1]} de ${a2}`
  if (m1 !== m2) return `${d1} de ${MESES[m1 - 1]} a ${d2} de ${MESES[m2 - 1]} de ${a2}`
  return `${d1} a ${d2} de ${MESES[m2 - 1]} de ${a2}`
}

// '2026-12-08' → 'Terça-feira, 8 de dezembro de 2026'
export function descreverDia(dia) {
  const [a, m, d] = dia.split('-').map(Number)
  return `${NOMES_DOS_DIAS[diaDaSemana(dia)]}, ${d} de ${MESES[m - 1]} de ${a}`
}
