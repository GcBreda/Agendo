// backend/src/utils/perfil.js
// Regras do perfil (Dia 27): formas de atendimento, UFs e os campos do endereço do consultório.
// Ficam fora das rotas para as regras, o controller e os testes usarem a mesma lista.

const MODALIDADES = ['PRESENCIAL', 'ONLINE', 'PRESENCIAL_E_ONLINE']

// As 27 unidades da federação: 26 estados e o Distrito Federal
const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB',
  'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']

const LIMITE_BIO = 500

// Endereço do consultório: o campo, o tamanho máximo, a mensagem de valor inválido e, para os
// obrigatórios de quem atende presencialmente, a mensagem de campo em branco.
const ENDERECO = [
  { campo: 'enderecoRua', max: 120, invalido: 'Rua inválida: até 120 caracteres.', obrigatorio: 'Informe a rua ou avenida do consultório.' },
  { campo: 'enderecoNumero', max: 10, invalido: 'Número inválido: até 10 caracteres.', obrigatorio: 'Informe o número (ou "s/n").' },
  { campo: 'enderecoComplemento', max: 60, invalido: 'Complemento inválido: até 60 caracteres.' },
  { campo: 'enderecoBairro', max: 80, invalido: 'Bairro inválido: até 80 caracteres.', obrigatorio: 'Informe o bairro.' },
  { campo: 'enderecoCidade', max: 80, invalido: 'Cidade inválida: até 80 caracteres.', obrigatorio: 'Informe a cidade.' },
  { campo: 'enderecoUf', max: 2, invalido: 'UF inválida.', obrigatorio: 'Escolha a UF.' },
  { campo: 'enderecoCep', max: 9, invalido: 'CEP inválido: use 00000-000.' }
]
const CAMPOS_DO_ENDERECO = ENDERECO.map(e => e.campo)

// O que do endereço é público (lista do Agendar), além da forma de atendimento.
// Rua, número, complemento e CEP não entram: muitos psicólogos atendem em casa.
const ENDERECO_PUBLICO = ['enderecoBairro', 'enderecoCidade', 'enderecoUf']

const atendePresencial = modalidade => modalidade === 'PRESENCIAL' || modalidade === 'PRESENCIAL_E_ONLINE'

// CEP com ou sem hífen; gravado sempre como 00000-000
const FORMATO_CEP = /^\d{5}-?\d{3}$/
const cepComHifen = cep => (cep.includes('-') ? cep : `${cep.slice(0, 5)}-${cep.slice(5)}`)

module.exports = {
  MODALIDADES, UFS, LIMITE_BIO, ENDERECO, CAMPOS_DO_ENDERECO, ENDERECO_PUBLICO,
  atendePresencial, FORMATO_CEP, cepComHifen
}
