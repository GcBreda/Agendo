// Testes de utils/configuracoes.js. Rodam com: npm test (dentro de frontend/)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  nomeDoPerfil, mostrarValor, valorNoCampo, valorParaEnviar, formularioDoPaciente, formularioDoProfissional,
  corpoDoPaciente, corpoDoProfissional, errosDaResposta, contadorDaBio, atendePresencial,
  CAMPOS_DO_ENDERECO, UFS, MODALIDADES, MENSAGEM_CONFIRA, MENSAGEM_FALHA,
} from './configuracoes.js'

test('campo vazio aparece como "Não informado"', () => {
  assert.equal(mostrarValor('Plano Fictício'), 'Plano Fictício')
  assert.equal(mostrarValor('  Plano Fictício '), 'Plano Fictício')
  assert.equal(mostrarValor(''), 'Não informado')
  assert.equal(mostrarValor('   '), 'Não informado')
  assert.equal(mostrarValor(null), 'Não informado')
  assert.equal(mostrarValor(undefined), 'Não informado')
})

test('nome do perfil', () => {
  assert.equal(nomeDoPerfil('PACIENTE'), 'Paciente')
  assert.equal(nomeDoPerfil('PROFISSIONAL'), 'Profissional')
  assert.equal(nomeDoPerfil('OUTRO'), '')
})

test('valor da sessão no campo, com vírgula e duas casas (Dia 28)', () => {
  assert.equal(valorNoCampo(180), '180,00')
  assert.equal(valorNoCampo('200.5'), '200,50') // o Prisma manda o Decimal como texto
  assert.equal(valorNoCampo('175.00'), '175,00')
  assert.equal(valorNoCampo(null), '')
  assert.equal(valorNoCampo(undefined), '')
  assert.equal(valorNoCampo('abc'), '')
})

test('valor digitado vai com ponto nos centavos; o ponto de milhar sai', () => {
  const casos = [
    ['180', '180'], ['180,5', '180.5'], ['180,50', '180.50'], ['1.000,00', '1000.00'], ['1.000', '1000'],
    ['10.000', '10000'], ['180.50', '180.50'], ['180.5', '180.5'], ['R$ 200,00', '200.00'], [' 90 ', '90'],
    ['', ''], [null, ''], ['abc', 'abc'], // o servidor recusa o que não for valor
  ]
  for (const [digitado, enviado] of casos) assert.equal(valorParaEnviar(digitado), enviado, String(digitado))
})

test('formulário do paciente começa com o que está salvo', () => {
  const cadastro = { planoSaude: 'Plano Fictício', usuario: { nome: 'Maria', email: 'm@exemplo.test', telefone: '(11) 90000-0000' } }
  assert.deepEqual(formularioDoPaciente(cadastro), { telefone: '(11) 90000-0000', planoSaude: 'Plano Fictício' })
  assert.deepEqual(formularioDoPaciente(undefined), { telefone: '', planoSaude: '' })
  assert.deepEqual(corpoDoPaciente({ telefone: '', planoSaude: 'X' }), { telefone: '', planoSaude: 'X' })
})

test('formulário do profissional: null vira texto vazio e o valor vem com vírgula', () => {
  const form = formularioDoProfissional({
    telefone: null, bio: 'Atendo adultos.', valorSessao: '180', modalidade: 'PRESENCIAL',
    enderecoRua: 'Avenida Fictícia', enderecoNumero: '10', enderecoComplemento: null, enderecoBairro: 'Centro',
    enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP', enderecoCep: null,
  })
  assert.deepEqual(form, {
    telefone: '', bio: 'Atendo adultos.', valorSessao: '180,00', modalidade: 'PRESENCIAL',
    enderecoCep: '', enderecoRua: 'Avenida Fictícia', enderecoNumero: '10', enderecoComplemento: '',
    enderecoBairro: 'Centro', enderecoCidade: 'Cidade Fictícia', enderecoUf: 'SP',
  })
  assert.equal(formularioDoProfissional(undefined).modalidade, '')
})

test('corpo do profissional: forma e endereço vão juntos; on-line manda só a forma', () => {
  const base = formularioDoProfissional({ telefone: '(15) 3000-0000', bio: '', valorSessao: 180 })
  // Sem forma escolhida: nem forma nem endereço
  assert.deepEqual(corpoDoProfissional(base), { telefone: '(15) 3000-0000', bio: '', valorSessao: '180.00' })
  // On-line: só a forma (o servidor apaga o endereço), mesmo com endereço no formulário
  assert.deepEqual(corpoDoProfissional({ ...base, modalidade: 'ONLINE', enderecoRua: 'Rua Velha' }),
    { telefone: '(15) 3000-0000', bio: '', valorSessao: '180.00', modalidade: 'ONLINE' })
  // Presencial: o endereço inteiro, inclusive o que está em branco (em branco apaga)
  const presencial = corpoDoProfissional({ ...base, modalidade: 'PRESENCIAL_E_ONLINE', enderecoRua: 'Rua Nova', enderecoUf: 'SP' })
  assert.equal(presencial.modalidade, 'PRESENCIAL_E_ONLINE')
  assert.deepEqual(CAMPOS_DO_ENDERECO.map(c => c.nome).filter(n => !(n in presencial)), [])
  assert.equal(presencial.enderecoRua, 'Rua Nova')
  assert.equal(presencial.enderecoComplemento, '')
})

test('erros: 422 vira mensagem por campo; o resto vira uma mensagem geral, sem detalhe técnico', () => {
  const erro422 = { response: { status: 422, data: { errors: [
    { path: 'telefone', msg: 'Telefone inválido' },
    { path: 'telefone', msg: 'outra mensagem do mesmo campo' },
    { path: 'enderecoUf', msg: 'Escolha a UF.' },
  ] } } }
  assert.deepEqual(errosDaResposta(erro422), {
    campos: { telefone: 'Telefone inválido', enderecoUf: 'Escolha a UF.' }, geral: MENSAGEM_CONFIRA,
  })
  for (const erro of [{ response: { status: 500, data: { error: 'Erro interno' } } }, { message: 'Network Error' }, undefined,
    { response: { status: 422, data: {} } }]) {
    assert.deepEqual(errosDaResposta(erro), { campos: {}, geral: MENSAGEM_FALHA })
  }
})

test('listas da tela: 27 UFs, 3 formas de atendimento e contador da apresentação', () => {
  assert.equal(UFS.length, 27)
  assert.equal(new Set(UFS).size, 27)
  assert.deepEqual(MODALIDADES.map(m => m.valor), ['PRESENCIAL', 'ONLINE', 'PRESENCIAL_E_ONLINE'])
  assert.equal(atendePresencial('PRESENCIAL_E_ONLINE'), true)
  assert.equal(atendePresencial('ONLINE'), false)
  assert.equal(atendePresencial(''), false)
  assert.equal(contadorDaBio('Olá'), '3 de 500 caracteres')
  assert.equal(contadorDaBio(null), '0 de 500 caracteres')
})
