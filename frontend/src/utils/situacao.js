// Situação de uma consulta: o nome que aparece na tela, as cores e o que ainda dá para fazer com ela.
// Fica num lugar só para todas as telas mostrarem igual (antes cada tela tinha a sua cópia).
//
// "etiqueta" é o selo com o nome da situação; "barra", a faixa fina colorida ao lado da consulta nas listas.
// As cores usadas aqui já têm versão no tema escuro (tema-escuro.css).

export const SITUACOES = {
  PENDENTE:   { nome: 'Pendente',   etiqueta: 'bg-amber-50 text-amber-700',   barra: 'bg-amber-400' },
  CONFIRMADO: { nome: 'Confirmada', etiqueta: 'bg-indigo-50 text-indigo-700', barra: 'bg-indigo-500' },
  REALIZADO:  { nome: 'Realizada',  etiqueta: 'bg-green-50 text-green-700',   barra: 'bg-green-500' },
  FALTOU:     { nome: 'Faltou',     etiqueta: 'bg-gray-100 text-gray-700',    barra: 'bg-gray-400' },
  CANCELADO:  { nome: 'Cancelada',  etiqueta: 'bg-red-50 text-red-600',       barra: 'bg-red-400' },
  REMARCADO:  { nome: 'Remarcada',  etiqueta: 'bg-gray-100 text-gray-500',    barra: 'bg-gray-300' },
}

export function situacao(status) {
  return SITUACOES[status] || SITUACOES.PENDENTE
}

// Pendente ou confirmada: ainda não teve desfecho. Realizada, falta e cancelada são finais.
const EM_ABERTO = ['PENDENTE', 'CONFIRMADO']

// true depois do horário de início; data inválida → null
function comecou(consulta, agora) {
  const inicio = new Date(consulta?.dataHora)
  if (Number.isNaN(inicio.getTime())) return null
  return inicio <= agora
}

// As mesmas regras do servidor (backend/src/controllers/agendamento.controller.js):
// antes do horário de início, o paciente ou o profissional podem cancelar;
// depois, não se cancela mais: o profissional registra se o paciente compareceu ou faltou.
export function podeCancelar(consulta, agora = new Date()) {
  return EM_ABERTO.includes(consulta?.status) && comecou(consulta, agora) === false
}

// Só o profissional confirma, e só a pendente (depois de confirmada, não há o que confirmar)
export function podeConfirmar(consulta, agora = new Date()) {
  return consulta?.status === 'PENDENTE' && comecou(consulta, agora) === false
}

export function podeRegistrarPresenca(consulta, agora = new Date()) {
  return EM_ABERTO.includes(consulta?.status) && comecou(consulta, agora) === true
}

// Próximas consultas: em aberto e ainda sem começar, da mais perto para a mais longe.
// A API manda da mais nova para a mais antiga; sem ordenar, o painel do profissional
// mostrava as mais distantes (18/12, 17/12...) no lugar das de hoje.
export function proximasConsultas(consultas, agora = new Date()) {
  return (consultas || [])
    .filter(consulta => podeCancelar(consulta, agora))
    .sort((a, b) => new Date(a.dataHora) - new Date(b.dataHora))
}

// Sessões que aconteceram, numa lista de consultas: quantas são e a data da última.
// Só conta consulta realizada e com horário já passado: futura, cancelada ou com falta não é sessão.
// (Antes, a tela de Prontuários contava todas e mostrava "última em" com a data de uma consulta futura.)
export function sessoesRealizadas(consultas, agora = new Date()) {
  let quantidade = 0
  let ultima = null
  for (const consulta of consultas || []) {
    if (consulta?.status !== 'REALIZADO') continue
    const data = new Date(consulta.dataHora)
    if (Number.isNaN(data.getTime()) || data > agora) continue
    quantidade++
    if (!ultima || data > ultima) ultima = data
  }
  return { quantidade, ultima }
}
