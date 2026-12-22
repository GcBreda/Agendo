// frontend/src/utils/agendar.js
// Regras e textos da tela Agendar que não dependem do React (por isso dá para testar com node --test).

// A data do campo é anterior a hoje? Datas "AAAA-MM-DD" comparam certo como texto.
// Quem digita o ano número por número faz o campo passar por 0002, 0020 e 0202 antes de 2026:
// nessas datas a tela não busca horários, só pede uma data a partir de hoje.
export function dataNoPassado(data, hoje) {
  return Boolean(data) && data < hoje
}

// Frase que o leitor de tela fala quando chegam os horários de uma data
// (quem enxerga vê a grade; quem não enxerga precisa saber se ela veio vazia).
export function resumoDosHorarios(horarios) {
  const livres = (horarios || []).filter(h => h.disponivel).length
  if (livres === 0) return 'Nenhum horário livre nesta data.'
  return livres === 1 ? '1 horário livre nesta data.' : `${livres} horários livres nesta data.`
}
