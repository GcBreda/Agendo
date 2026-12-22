// Onde é a consulta (Dia 29): forma de atendimento, endereço do consultório em texto e os links do
// Waze e do Google Maps. Funções puras, testadas com node --test.
//
// O endereço completo (rua, número, complemento e CEP) só chega da API nas consultas em aberto do
// próprio paciente. Na lista pública do Agendar vêm só o bairro, a cidade e a UF.

const NOMES_DAS_MODALIDADES = {
  PRESENCIAL: 'Presencial',
  ONLINE: 'On-line',
  PRESENCIAL_E_ONLINE: 'Presencial e on-line',
}

export const nomeDaModalidade = modalidade => NOMES_DAS_MODALIDADES[modalidade] || ''

const limpo = valor => (typeof valor === 'string' ? valor.trim() : '')

// "Centro, Sorocaba – SP": o que qualquer pessoa vê no Agendar
export function localPublico(p) {
  const cidadeUf = [limpo(p?.enderecoCidade), limpo(p?.enderecoUf)].filter(Boolean).join(' – ')
  return [limpo(p?.enderecoBairro), cidadeUf].filter(Boolean).join(', ')
}

// Rua e cidade bastam para abrir o mapa
export const temEnderecoCompleto = p => Boolean(limpo(p?.enderecoRua) && limpo(p?.enderecoCidade))

// "Avenida Fictícia, 1000 – Sala 12, Centro, Sorocaba – SP, 18000-000": para ler na tela
export function enderecoEmTexto(p) {
  const ruaENumero = [limpo(p?.enderecoRua), limpo(p?.enderecoNumero)].filter(Boolean).join(', ')
  const primeiraParte = [ruaENumero, limpo(p?.enderecoComplemento)].filter(Boolean).join(' – ')
  return [primeiraParte, localPublico(p), limpo(p?.enderecoCep)].filter(Boolean).join(', ')
}

// Para os mapas: sem o complemento (sala, apartamento), que atrapalha a busca, e com o país no fim
export function enderecoParaMapa(p) {
  const ruaENumero = [limpo(p?.enderecoRua), limpo(p?.enderecoNumero)].filter(Boolean).join(', ')
  const cidadeUf = [limpo(p?.enderecoCidade), limpo(p?.enderecoUf)].filter(Boolean).join(' - ')
  return [ruaENumero, limpo(p?.enderecoBairro), cidadeUf, limpo(p?.enderecoCep), 'Brasil'].filter(Boolean).join(', ')
}

// Formatos conferidos na documentação oficial em 19/12/2026:
// - Google Maps URLs: https://www.google.com/maps/search/?api=1&query=... (api=1 e query obrigatórios)
//   https://developers.google.com/maps/documentation/urls/get-started
// - Waze Deep Links: https://waze.com/ul?q=... (o valor vai codificado na URL)
//   https://developers.google.com/waze/deeplinks
// encodeURIComponent codifica espaço, &, # e ?: um endereço não consegue acrescentar parâmetros ao link.
// O local numa linha só, para o resumo da consulta: "On-line" ou "Presencial: Rua..., 10..."
export function localEmTexto(p) {
  const modalidade = nomeDaModalidade(p?.modalidade)
  if (!modalidade || p.modalidade === 'ONLINE' || !temEnderecoCompleto(p)) return modalidade
  return `${modalidade}: ${enderecoEmTexto(p)}`
}

export const linkGoogleMaps = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoParaMapa(p))}`
export const linkWaze = p => `https://waze.com/ul?q=${encodeURIComponent(enderecoParaMapa(p))}`
