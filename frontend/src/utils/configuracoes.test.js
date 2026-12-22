// Testes de utils/configuracoes.js. Rodam com: npm test (dentro de frontend/)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nomeDoPerfil, camposDoPerfil, dadosDoPerfil, mostrarValor } from './configuracoes.js'

const nomesDosCampos = (perfil) => camposDoPerfil(perfil).map(c => c.nome)

test('plano de saúde aparece só para o paciente', () => {
  assert.deepEqual(nomesDosCampos('PACIENTE'), ['nome', 'email', 'telefone', 'planoSaude'])
  assert.equal(nomesDosCampos('PROFISSIONAL').includes('planoSaude'), false)
})

test('profissional vê só o que o servidor já entrega: nome e e-mail', () => {
  assert.deepEqual(nomesDosCampos('PROFISSIONAL'), ['nome', 'email'])
  // perfil desconhecido não ganha campo de paciente
  assert.deepEqual(nomesDosCampos(undefined), ['nome', 'email'])
})

test('telefone e plano vêm do cadastro do paciente; nome e e-mail, do login', () => {
  const doCadastro = camposDoPerfil('PACIENTE').filter(c => c.doCadastro).map(c => c.nome)
  assert.deepEqual(doCadastro, ['telefone', 'planoSaude'])

  const usuario  = { nome: 'Maria Teste', email: 'maria@exemplo.test', perfil: 'PACIENTE' }
  const cadastro = { planoSaude: 'Plano Fictício', usuario: { telefone: '(11) 90000-0000' } }
  assert.deepEqual(dadosDoPerfil(usuario, cadastro), {
    nome: 'Maria Teste', email: 'maria@exemplo.test',
    telefone: '(11) 90000-0000', planoSaude: 'Plano Fictício',
  })
  // sem cadastro carregado, nada quebra e os campos ficam vazios
  assert.equal(dadosDoPerfil(usuario, undefined).telefone, '')
  assert.equal(dadosDoPerfil(null, null).nome, '')
})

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
