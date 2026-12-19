// Regras da tela Configurações, fora do componente para poderem ser testadas com node --test.
// Desde o Dia 28, o Perfil salva de verdade: telefone e plano de saúde do paciente; telefone,
// valor da sessão, apresentação, forma de atendimento e endereço do consultório do profissional.
// As regras de verdade ficam no servidor (express-validator): aqui só se prepara o que vai e se
// mostra o que voltou.

// Nome do perfil para mostrar embaixo do nome da pessoa
export function nomeDoPerfil(perfil) {
  if (perfil === 'PACIENTE') return 'Paciente'
  if (perfil === 'PROFISSIONAL') return 'Profissional'
  return ''
}

// Campo vazio aparece como "Não informado", e não como um exemplo que parece dado de verdade
export function mostrarValor(valor) {
  const texto = typeof valor === 'string' ? valor.trim() : ''
  return texto || 'Não informado'
}

export const LIMITE_BIO = 500

export const MODALIDADES = [
  { valor: 'PRESENCIAL', rotulo: 'Presencial', detalhe: 'no consultório' },
  { valor: 'ONLINE', rotulo: 'On-line', detalhe: 'por vídeo' },
  { valor: 'PRESENCIAL_E_ONLINE', rotulo: 'Presencial e on-line', detalhe: 'dos dois jeitos' },
]

export const atendePresencial = modalidade => modalidade === 'PRESENCIAL' || modalidade === 'PRESENCIAL_E_ONLINE'

// As 27 unidades da federação: 26 estados e o Distrito Federal
export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB',
  'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']

// Campos do endereço do consultório, na ordem da tela. "max" é o mesmo limite do servidor;
// "autoComplete" deixa o navegador preencher o que já sabe.
export const CAMPOS_DO_ENDERECO = [
  { nome: 'enderecoCep', rotulo: 'CEP (opcional)', max: 9, autoComplete: 'postal-code', inputMode: 'numeric' },
  { nome: 'enderecoRua', rotulo: 'Rua ou avenida', max: 120, autoComplete: 'address-line1' },
  { nome: 'enderecoNumero', rotulo: 'Número', max: 10, autoComplete: 'off' },
  { nome: 'enderecoComplemento', rotulo: 'Complemento (opcional)', max: 60, autoComplete: 'address-line2' },
  { nome: 'enderecoBairro', rotulo: 'Bairro', max: 80, autoComplete: 'address-level3' },
  { nome: 'enderecoCidade', rotulo: 'Cidade', max: 80, autoComplete: 'address-level2' },
  { nome: 'enderecoUf', rotulo: 'UF', autoComplete: 'address-level1' },
]
const NOMES_DO_ENDERECO = CAMPOS_DO_ENDERECO.map(c => c.nome)

const texto = valor => (typeof valor === 'string' ? valor : '')

// Valor da sessão no campo, do jeito brasileiro: 180 → "180,00"; "200.5" → "200,50"
export function valorNoCampo(valor) {
  const numero = Number(valor)
  if (valor === null || valor === undefined || valor === '' || !Number.isFinite(numero)) return ''
  return numero.toFixed(2).replace('.', ',')
}

// O que a pessoa digitou no valor, no formato que o servidor aceita (ponto nos centavos):
// "180,50" → "180.50"; "1.000,00" → "1000.00"; "1.000" → "1000"; "R$ 90" → "90".
// Ponto seguido de 3 algarismos é separador de milhar, como se escreve no Brasil; com 1 ou 2, centavos.
// Não confere a faixa nem o formato: quem decide é o servidor, que responde com a mensagem certa.
export function valorParaEnviar(digitado) {
  let t = texto(digitado).replace(/R\$/gi, '').replace(/\s/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  return t
}

// O formulário começa com o que está salvo; campo sem valor vira texto vazio
export function formularioDoPaciente(cadastro) {
  return {
    telefone: texto(cadastro?.usuario?.telefone),
    planoSaude: texto(cadastro?.planoSaude),
  }
}

export function formularioDoProfissional(perfil) {
  const form = {
    telefone: texto(perfil?.telefone),
    bio: texto(perfil?.bio),
    valorSessao: valorNoCampo(perfil?.valorSessao),
    modalidade: texto(perfil?.modalidade),
  }
  for (const nome of NOMES_DO_ENDERECO) form[nome] = texto(perfil?.[nome])
  return form
}

// O que vai no PATCH. O texto vai como foi digitado: o servidor tira os espaços das pontas,
// e campo em branco apaga.
export function corpoDoPaciente(form) {
  return { telefone: form.telefone, planoSaude: form.planoSaude }
}

// A forma de atendimento vai junto com o endereço (regra do servidor). Sem forma escolhida, nenhum
// dos dois vai. Quem atende só on-line manda só a forma: o servidor apaga o endereço.
export function corpoDoProfissional(form) {
  const corpo = { telefone: form.telefone, bio: form.bio, valorSessao: valorParaEnviar(form.valorSessao) }
  if (!form.modalidade) return corpo
  corpo.modalidade = form.modalidade
  if (atendePresencial(form.modalidade)) for (const nome of NOMES_DO_ENDERECO) corpo[nome] = form[nome]
  return corpo
}

export const MENSAGEM_CONFIRA = 'Confira os campos marcados.'
export const MENSAGEM_FALHA = 'Não foi possível salvar agora. Seus dados continuam como estavam. Tente de novo em instantes.'

// Erro do servidor → mensagem de cada campo e uma mensagem geral.
// 422 traz { errors: [{ msg, path }] } (o servidor não repete o valor enviado); a primeira mensagem
// de cada campo vale. Qualquer outro erro (rede, 404, 500) vira a mensagem geral, sem detalhe técnico.
export function errosDaResposta(erro) {
  const lista = erro?.response?.status === 422 ? erro.response.data?.errors : null
  if (!Array.isArray(lista) || lista.length === 0) return { campos: {}, geral: MENSAGEM_FALHA }
  const campos = {}
  for (const { path, msg } of lista) if (path && msg && !campos[path]) campos[path] = msg
  return { campos, geral: MENSAGEM_CONFIRA }
}

export function contadorDaBio(bio) {
  return `${texto(bio).length} de ${LIMITE_BIO} caracteres`
}
