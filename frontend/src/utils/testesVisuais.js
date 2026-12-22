// frontend/src/utils/testesVisuais.js
// Testes visuais: comparações de aparência que o grupo vê na aba "Testes" da página inicial,
// pelo link do site, sem instalar nada. São só prints, com dados fictícios: nada aqui muda o
// sistema nem chama a API. Os prints de cada teste ficam em public/testes-visuais/<id>/.
//
// Para pôr um teste novo: os prints em public/testes-visuais/<id>/, um item em TESTES e, se ele
// tiver tela própria, a rota em App.jsx.

export const PASTA_DOS_PRINTS = '/testes-visuais'

// Lista da aba Testes, do mais novo para o mais antigo
export const TESTES = [
  {
    id: 'fundo-pastel',
    titulo: 'Fundo pastel',
    data: '11/12/2026',
    resumo: 'O fundo das telas do tema claro em oito tons pastel, ao lado da cor atual, no computador e no celular.',
    rota: '/testes/fundo-pastel',
    capa: `${PASTA_DOS_PRINTS}/fundo-pastel/capa.webp`,
  },
]

// ── Teste "Fundo pastel" ─────────────────────────────────────

export const TELAS_DO_FUNDO = [
  ['inicial', 'Página inicial'],
  ['login', 'Entrar'],
  ['cadastro', 'Criar conta'],
  ['recuperar-senha', 'Recuperar senha'],
  ['nao-encontrada', 'Página não encontrada'],
  ['paciente-inicio', 'Paciente: Início'],
  ['paciente-agendar', 'Paciente: Agendar'],
  ['paciente-consultas', 'Paciente: Minhas consultas'],
  ['paciente-historico', 'Paciente: Histórico'],
  ['paciente-configuracoes', 'Paciente: Configurações'],
  ['prof-visao-geral', 'Profissional: Visão geral'],
  ['prof-agenda', 'Profissional: Agenda'],
  ['prof-horarios', 'Profissional: Meus horários'],
  ['prof-pacientes', 'Profissional: Pacientes'],
  ['prof-prontuarios', 'Profissional: Prontuários'],
  ['prof-financeiro', 'Profissional: Financeiro'],
  ['prof-codigo-etica', 'Profissional: Código de Ética'],
  ['prof-dsm5', 'Profissional: DSM-5'],
  ['prof-documentos-cfp', 'Profissional: Documentos CFP'],
  ['prof-configuracoes', 'Profissional: Configurações'],
].map(([id, nome]) => ({ id, nome }))

// A cor atual (gray-50 do Tailwind) e oito tons pastel com a mesma claridade
// (OKLCH 0,955; a baunilha 0,966, porque o amarelo precisa de mais luz): muda só o tom.
export const CORES_DO_FUNDO = [
  { id: 'atual',    nome: 'Atual',    hex: '#F9FAFB' },
  { id: 'rosa',     nome: 'Rosa',     hex: '#FEEAED' },
  { id: 'pessego',  nome: 'Pêssego',  hex: '#FFEDE1' },
  { id: 'baunilha', nome: 'Baunilha', hex: '#FCF4D6' },
  { id: 'salvia',   nome: 'Sálvia',   hex: '#E8F4E5' },
  { id: 'menta',    nome: 'Menta',    hex: '#DEF8EE' },
  { id: 'ceu',      nome: 'Azul-céu', hex: '#E1F3FE' },
  { id: 'lavanda',  nome: 'Lavanda',  hex: '#EDEEFF' },
  { id: 'lilas',    nome: 'Lilás',    hex: '#FAEBFA' },
]

// Cinza dos textos que ficam direto sobre o fundo (gray-500) e o mínimo para texto pequeno (WCAG, nível AA)
export const CINZA_DO_TEXTO = '#6B7280'
export const CONTRASTE_MINIMO = 4.5

// Contraste entre duas cores pela fórmula da WCAG: de 1 (iguais) a 21 (preto no branco)
export function contraste(hexA, hexB) {
  const luz = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [clara, escura] = [luz(hexA), luz(hexB)].sort((a, b) => b - a)
  return (clara + 0.05) / (escura + 0.05)
}

// Onde está o print de uma tela numa cor: computador (1366 × 768) ou celular (390 × 844)
export function caminhoDoPrint(aparelho, telaId, corId) {
  return `${PASTA_DOS_PRINTS}/fundo-pastel/${aparelho}/${telaId}--${corId}.webp`
}

// O que a grade mostra:
// - modo "tela": uma tela nas nove cores (para comparar as cores lado a lado);
// - modo "cor": uma cor nas vinte telas (para ver o sistema inteiro numa cor).
// Id que não existe cai na primeira tela ou na primeira cor, em vez de mostrar print quebrado.
export function itensDaGrade(modo, telaId, corId) {
  const tela = TELAS_DO_FUNDO.find(t => t.id === telaId) ?? TELAS_DO_FUNDO[0]
  const cor = CORES_DO_FUNDO.find(c => c.id === corId) ?? CORES_DO_FUNDO[0]
  return modo === 'cor'
    ? TELAS_DO_FUNDO.map(t => ({ tela: t, cor }))
    : CORES_DO_FUNDO.map(c => ({ tela, cor: c }))
}

// Anda na lista dando a volta: depois do último vem o primeiro, antes do primeiro, o último
export function darAVolta(indice, passo, total) {
  if (total <= 0) return 0
  return (((indice + passo) % total) + total) % total
}

// "4,2:1, abaixo de 4,5" (baixo: true) ou "4,6:1"
export function descreverContraste(contraste) {
  const valor = contraste.toFixed(1).replace('.', ',')
  const baixo = contraste < CONTRASTE_MINIMO
  return { baixo, texto: baixo ? `${valor}:1, abaixo de 4,5` : `${valor}:1` }
}
