// Testes de utils/endereco.js (Dia 29). Rodam com: npm test (dentro de frontend/)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  localEmTexto,
  nomeDaModalidade, localPublico, temEnderecoCompleto, enderecoEmTexto, enderecoParaMapa, linkGoogleMaps, linkWaze,
} from './endereco.js'

// Endereço fictício
const CONSULTORIO = {
  modalidade: 'PRESENCIAL', enderecoRua: 'Avenida Fictícia', enderecoNumero: '1000', enderecoComplemento: 'Sala 12',
  enderecoBairro: 'Centro', enderecoCidade: 'Sorocaba', enderecoUf: 'SP', enderecoCep: '18000-000',
}

test('nome da forma de atendimento', () => {
  assert.equal(nomeDaModalidade('PRESENCIAL'), 'Presencial')
  assert.equal(nomeDaModalidade('ONLINE'), 'On-line')
  assert.equal(nomeDaModalidade('PRESENCIAL_E_ONLINE'), 'Presencial e on-line')
  assert.equal(nomeDaModalidade(null), '')
  assert.equal(nomeDaModalidade('OUTRA'), '')
})

test('endereço em texto, para ler na tela', () => {
  assert.equal(enderecoEmTexto(CONSULTORIO), 'Avenida Fictícia, 1000 – Sala 12, Centro, Sorocaba – SP, 18000-000')
  assert.equal(enderecoEmTexto({ ...CONSULTORIO, enderecoComplemento: null, enderecoCep: '', enderecoNumero: 's/n' }),
    'Avenida Fictícia, s/n, Centro, Sorocaba – SP')
  assert.equal(localPublico(CONSULTORIO), 'Centro, Sorocaba – SP')
  assert.equal(localPublico({ enderecoCidade: 'Sorocaba' }), 'Sorocaba')
  assert.equal(localPublico(undefined), '')
})

test('o mapa só abre com rua e cidade', () => {
  assert.equal(temEnderecoCompleto(CONSULTORIO), true)
  // Consulta que não está em aberto: a API manda só bairro, cidade e UF
  assert.equal(temEnderecoCompleto({ modalidade: 'PRESENCIAL', enderecoBairro: 'Centro', enderecoCidade: 'Sorocaba', enderecoUf: 'SP' }), false)
  assert.equal(temEnderecoCompleto({ enderecoRua: '   ', enderecoCidade: 'Sorocaba' }), false)
  assert.equal(temEnderecoCompleto(null), false)
})

test('links do Google Maps e do Waze: endereço oficial, sem o complemento, com o país', () => {
  const esperado = 'Avenida Fictícia, 1000, Centro, Sorocaba - SP, 18000-000, Brasil'
  assert.equal(enderecoParaMapa(CONSULTORIO), esperado)

  const maps = new URL(linkGoogleMaps(CONSULTORIO))
  assert.equal(maps.origin + maps.pathname, 'https://www.google.com/maps/search/')
  assert.equal(maps.searchParams.get('api'), '1')
  assert.equal(maps.searchParams.get('query'), esperado)

  const waze = new URL(linkWaze(CONSULTORIO))
  assert.equal(waze.origin + waze.pathname, 'https://waze.com/ul')
  assert.equal(waze.searchParams.get('q'), esperado)
  assert.ok(linkWaze(CONSULTORIO).includes('Avenida%20Fict%C3%ADcia'), 'espaço vira %20, como pede a documentação do Waze')
})

test('um endereço com & # ? não acrescenta parâmetros ao link', () => {
  const estranho = { ...CONSULTORIO, enderecoRua: 'Rua A & B #2 ?api=0&query=outra' }
  for (const link of [linkGoogleMaps(estranho), linkWaze(estranho)]) {
    const url = new URL(link)
    assert.equal(url.hash, '')
    assert.deepEqual([...url.searchParams.keys()], url.hostname === 'waze.com' ? ['q'] : ['api', 'query'])
  }
  assert.equal(new URL(linkGoogleMaps(estranho)).searchParams.get('api'), '1')
})

test('local do resumo da consulta: forma de atendimento e, se houver, o endereço', () => {
  const cheio = localEmTexto({ ...CONSULTORIO, modalidade: 'PRESENCIAL' })
  assert.equal(cheio, `Presencial: ${enderecoEmTexto(CONSULTORIO)}`)
  assert.equal(localEmTexto({ ...CONSULTORIO, modalidade: 'ONLINE' }), 'On-line')
  assert.equal(localEmTexto({ modalidade: 'PRESENCIAL' }), 'Presencial')
  for (const vazio of [undefined, null, {}, CONSULTORIO]) assert.equal(localEmTexto({ ...vazio, modalidade: undefined }), '')
  assert.equal(localEmTexto(undefined), '')
})
