// Preferências de tela guardadas neste navegador (localStorage). Só escolhas de exibição, nunca dado
// pessoal, token ou valor. Se o navegador não deixar guardar (modo privado, armazenamento cheio),
// a tela funciona igual e a escolha vale só até recarregar.

const CHAVE_VALORES = 'agendo_valores_escondidos'

// Financeiro (Dia 24): os valores em reais estão escondidos?
export function valoresEscondidos(armazenamento = globalThis.localStorage) {
  try {
    return armazenamento?.getItem(CHAVE_VALORES) === '1'
  } catch {
    return false
  }
}

export function guardarValoresEscondidos(escondido, armazenamento = globalThis.localStorage) {
  try {
    if (escondido) armazenamento?.setItem(CHAVE_VALORES, '1')
    else armazenamento?.removeItem(CHAVE_VALORES)
  } catch {
    // sem armazenamento: a escolha vale até recarregar a página
  }
}
