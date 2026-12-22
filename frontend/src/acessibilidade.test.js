// Testes de guarda de acessibilidade. Eles leem o código das telas (.jsx) e barram nove erros
// que o teste de telas de 07/12 achou:
//  1. Elemento que não é botão nem link com onClick. O mouse e o dedo usam, mas o teclado
//     (Tab, Enter, Espaço) e o leitor de tela não chegam nele. Era o caso dos cartões de
//     profissional do Agendar: sem mouse, não dava para marcar consulta (problema 1).
//  2. Botão que mostra só "✕" ou "×", sem aria-label. O leitor de tela fala só "botão",
//     sem dizer para que serve (problema 22).
//  3. Link ou botão de texto pequeno com menos de 44 px de altura no celular, difícil de
//     acertar com o dedo (problema 4). Em todas as telas, e também nas telas de toque mais largas
//     (celular deitado, tablet): o tamanho de computador só volta com mouse (variante mouse:).
//  4. Campo com letra menor que 16 px no celular: o iPhone dá zoom sozinho ao tocar nele
//     (problema 9). Quem garante os 16 px é uma regra do index.css (Dia 10); o teste confere a
//     regra e que nenhum campo usa um tamanho que ela não cobre.
//  5. Título do topo do painel cortado com "..." no celular e botões do topo pequenos (problemas
//     10 e 4, Dia 11): o título quebra em até 2 linhas, e no celular o topo só tem o menu e a ajuda,
//     com 44 px; o tamanho da letra e o tema ficam no menu lateral. Nas telas de entrada (Entrar,
//     Cadastro, Recuperar senha), os botões de letra e tema do canto também têm 44 px no celular.
//  6. Coisas que passam da tela no celular (Dia 12): os passos do Agendar em 320 px (problema 14),
//     janela sem altura máxima (problema 16), lista com rolagem própria dentro da página, que já
//     rola (problema 11), o valor do ano no Financeiro (problema 15) e o topo da página inicial (em 320 px
//     com letra 125%).
//  7. Telas largas (Dia 13): conteúdo esticado na largura toda (problema 13) e linhas de texto longas
//     demais, com até 265 letras em 1920 px (problema 12). O confortável é de 60 a 90.
//  8. Nome de pessoa cortado com "..." (problema 17, Dia 13): nas listas, o nome quebra linha e
//     aparece inteiro.
//  9. Seção que abre e fecha sem dizer se está aberta (problema 22, Dia 13): o leitor de tela fala
//     "botão" e mais nada; com aria-expanded, fala "recolhido" ou "expandido".
// Não é um leitor completo de JSX: ele acha as tags de abertura (<div ...>) e lê os atributos.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const PASTA_SRC = fileURLToPath(new URL('.', import.meta.url))

// Elementos que o teclado já alcança e aciona sozinho
const INTERATIVOS = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary'])

function arquivosJsx(pasta) {
  return readdirSync(pasta).flatMap(nome => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return arquivosJsx(caminho)
    return nome.endsWith('.jsx') ? [caminho] : []
  })
}

// Troca os comentários por espaços (do mesmo tamanho, para as linhas não mudarem de número)
function semComentarios(codigo) {
  const apagar = trecho => trecho.replace(/[^\n]/g, ' ')
  return codigo
    .replace(/\/\*[\s\S]*?\*\//g, apagar)
    .replace(/^[ \t]*\/\/.*$/gm, apagar)
}

// Acha as tags de abertura do JSX. Para cada uma devolve o nome, o texto dos atributos,
// a linha e, nos botões, o que vem até o </button>.
export function tagsDeAbertura(fonte) {
  const codigo = semComentarios(fonte)
  const tags = []
  const inicioDeTag = /<([A-Za-z][\w.]*)(?=[\s>/])/g
  let achado
  let linha = 1
  let contouAte = 0
  while ((achado = inicioDeTag.exec(codigo))) {
    for (; contouAte < achado.index; contouAte++) if (codigo[contouAte] === '\n') linha++

    // "a < b" e "lista<b" são comparações, não JSX: no JSX, antes do "<" não vem nome nem ")"
    // (a não ser a palavra return, como em "return <div>")
    let k = achado.index - 1
    while (k >= 0 && /\s/.test(codigo[k])) k--
    const ehComparacao = /[\w)\]]/.test(codigo[k] ?? '') && !/(^|[^\w$])return$/.test(codigo.slice(Math.max(0, k - 6), k + 1))
    if (ehComparacao) continue

    // Anda até o ">" que fecha a tag. Dentro de { } (código), de aspas e de crases,
    // um ">" não fecha nada: é o caso de onClick={() => a > b}.
    const pilha = ['tag']
    let i = inicioDeTag.lastIndex
    for (; i < codigo.length && pilha.length; i++) {
      const c = codigo[i]
      const onde = pilha[pilha.length - 1]
      if (onde === 'tag' || onde === 'codigo') {
        if (c === '{') pilha.push('codigo')
        else if (c === '}' && onde === 'codigo') pilha.pop()
        else if (c === '"' || c === "'") {
          i++
          while (i < codigo.length && codigo[i] !== c) i += codigo[i] === '\\' ? 2 : 1
        }
        else if (c === '`' && onde === 'codigo') pilha.push('crase')
        else if (c === '>' && onde === 'tag') pilha.pop()
      } else if (onde === 'crase') {
        if (c === '\\') i++
        else if (c === '`') pilha.pop()
        else if (c === '$' && codigo[i + 1] === '{') { pilha.push('codigo'); i++ }
      }
    }
    const atributos = codigo.slice(inicioDeTag.lastIndex, i - 1)
    const tag = { tag: achado[1], atributos, linha }
    if (tag.tag === 'button' && !atributos.trimEnd().endsWith('/')) {
      const fim = codigo.indexOf('</button>', i)
      tag.conteudo = codigo.slice(i, fim).replace(/\{\s*\}/g, '').trim()
    }
    tags.push(tag)
  }
  return tags
}

function todasAsTags() {
  return arquivosJsx(PASTA_SRC).flatMap(arquivo => {
    const nome = relative(PASTA_SRC, arquivo).split(sep).join('/')
    return tagsDeAbertura(readFileSync(arquivo, 'utf8')).map(t => ({ ...t, arquivo: nome }))
  })
}

test('a leitura de tags entende setas, aspas e crases dentro dos atributos', () => {
  const exemplo = [
    'const menor = a < b',
    'return (',
    "  <div className={`p-2 ${ativo ? 'a' : 'b'}`} onClick={() => n > 1 && abrir('>')}>",
    '    {/* <span onClick={x}> dentro de comentário não conta */}',
    '    <button aria-label="Fechar" onClick={fechar}>✕</button>',
    '    <Icone tamanho={2} />',
    '  </div>',
    ')',
  ].join('\n')
  const tags = tagsDeAbertura(exemplo)
  assert.deepEqual(tags.map(t => t.tag), ['div', 'button', 'Icone'])
  assert.match(tags[0].atributos, /onClick=\{\(\) => n > 1 && abrir\('>'\)\}$/)
  assert.equal(tags[0].linha, 3)
  assert.equal(tags[1].conteudo, '✕')
})

test('só botão e link recebem onClick (o teclado e o leitor de tela chegam neles)', () => {
  const ehFundoDeJanela = t => /className="[^"]*\bfixed inset-0\b/.test(t.atributos)
  const soParaOClique = t => /onClick=\{\s*\(?\s*(\w+)\s*\)?\s*=>\s*\1\.stopPropagation\(\)\s*\}/.test(t.atributos)

  const problemas = todasAsTags()
    .filter(t => /\bonClick=/.test(t.atributos))
    // Componente com letra maiúscula (<Botao onClick>) decide sozinho o que desenha; o arquivo dele é lido também.
    .filter(t => /^[a-z]/.test(t.tag) && !INTERATIVOS.has(t.tag))
    // Exceções: o fundo escuro atrás das janelas e do menu (clicar fora fecha; o teclado fecha com Esc
    // ou com o botão Fechar) e o onClick que só impede o clique de chegar a esse fundo.
    .filter(t => !ehFundoDeJanela(t) && !soParaOClique(t))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag} onClick>`)

  assert.deepEqual(problemas, [],
    'Use <button type="button"> para ações (ou <a>/<Link> quando leva a outra página). ' +
    'Um <div> com onClick não recebe o foco do Tab nem responde a Enter e Espaço.')
})

test('botão que mostra só ✕ ou × tem aria-label (o leitor de tela precisa de um nome)', () => {
  const problemas = todasAsTags()
    .filter(t => t.tag === 'button' && /^(✕|×|✖|&times;|x|X)$/.test(t.conteudo ?? ''))
    .filter(t => !/\baria-label=/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <button>${t.conteudo}</button>`)

  assert.deepEqual(problemas, [], 'Use o componente BotaoFechar, que já tem aria-label="Fechar" e 44 × 44 px.')
})

test('links e botões de texto pequeno têm 44 px de altura no celular e em tela de toque (todas as telas)', () => {
  // O que garante 44 px: altura mínima de 44 px ou mais, altura fixa de 44 px ou mais (h-11 em diante)
  // ou espaço interno que já soma isso com uma linha de texto (py-3.5 ou mais; py-3 com text-sm,
  // porque a linha do text-sm tem 20 px e 12 + 20 + 12 = 44).
  const temAltura = a =>
    /min-h-\[(4[4-9]|[5-9]\d|\d{3})px\]|\bh-(1[1-9]|[2-9]\d)\b|\bpy-(3\.5|[4-9])\b/.test(a) || (/\bpy-3\b/.test(a) && /\btext-(sm|base)\b/.test(a))
  // Sem exceções desde o Dia 21: os links "Termos de Uso" e "Política de Privacidade" do Cadastro,
  // que não levavam a lugar nenhum (href="#", problema 5), agora abrem as páginas e têm 44 px.

  const problemas = todasAsTags()
    // Link é texto, e texto solto tem a altura da linha (cerca de 16 px). Botão só entra quando
    // tem texto pequeno: os cartões e cabeçalhos de seção já são altos por causa do conteúdo.
    .filter(t => /^(a|Link)$/.test(t.tag) || (t.tag === 'button' && /\btext-(xs|sm)\b/.test(t.atributos)))
    .filter(t => !temAltura(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)

  assert.deepEqual(problemas, [],
    'No celular, use min-h-[44px] mouse:min-h-0 (com inline-flex items-center num link de texto). ' +
    'A partir de 640 px com mouse, mouse:min-h-0 devolve o tamanho de antes.')

  // O tamanho de computador só volta com mouse. Com sm: (só a largura), o celular deitado e o tablet,
  // que são de toque, ficavam com os alvos pequenos do computador.
  const voltaSemMouse = todasAsTags()
    .filter(t => /(^|[\s"'`])(sm|md):min-h-/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)
  assert.deepEqual(voltaSemMouse, [], 'Use mouse:min-h-0 no lugar de sm:min-h-0 ou md:min-h-0.')
  const config = readFileSync(fileURLToPath(new URL('../tailwind.config.js', import.meta.url)), 'utf8')
  assert.match(config, /mouse: \{ raw: '\(min-width: 640px\) and \(pointer: fine\)' \}/,
    'tailwind.config.js: falta a variante mouse: (a partir de 640 px e com mouse).')
})

test('nenhuma classe max-[...]: o Tailwind não as gera com a tela "raw" da variante mouse: (19/12)', () => {
  // Desde o Dia 9, o tailwind.config.js tem a tela mouse: { raw: ... }. Com ela, o Tailwind deixa de gerar
  // as variantes max-*, sem avisar: a classe fica no código e não faz nada. Foi o que aconteceu com os passos
  // do Agendar em 320 px. Para regras de tela estreita, use @media no index.css.
  const comMax = todasAsTags()
    .filter(t => /(^|[\s"'`])max-\[/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)
  assert.deepEqual(comMax, [], 'Troque max-[...]: por uma regra @media no index.css.')
  const css = readFileSync(join(PASTA_SRC, 'index.css'), 'utf8')
  assert.match(css, /@media \(max-width: 359\.98px\) \{[\s\S]*\.passo-so-leitor \{/, 'index.css: falta a regra dos passos do Agendar')
})

test('campos com pelo menos 16 px no celular e em telas de toque (regra do index.css)', () => {
  // 1) A regra existe, com o piso de 16 px para cada tamanho que os campos usam
  const css = readFileSync(join(PASTA_SRC, 'index.css'), 'utf8').replace(/\r\n/g, '\n')
  const bloco = css.match(/@media \(max-width: 639\.98px\), \(pointer: coarse\) \{\n([\s\S]*?)\n\}/)
  assert.ok(bloco, 'index.css: falta o @media (max-width: 639.98px), (pointer: coarse) dos campos')
  const regras = bloco[1]
  assert.match(regras, /^\s*input, select, textarea \{ font-size: max\(16px, 1rem\); \}/m, 'falta o piso dos campos sem classe de tamanho')
  for (const [classe, rem] of [['xs', '0.75rem'], ['sm', '0.875rem'], ['base', '1rem'], ['lg', '1.125rem']]) {
    const linha = new RegExp(`:is\\(input, select, textarea\\)\\.text-${classe}\\s+\\{ font-size: max\\(16px, ${rem.replace('.', '\\.')}\\); \\}`)
    assert.match(regras, linha, `falta o piso de 16 px para campos com text-${classe}`)
  }

  // 2) Nenhum campo foge da regra: tamanho em px no Tailwind (text-[13px]) ou fontSize no style
  const fora = todasAsTags()
    .filter(t => ['input', 'select', 'textarea'].includes(t.tag))
    .filter(t => /\btext-\[/.test(t.atributos) || /fontSize/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)
  assert.deepEqual(fora, [],
    'Use text-xs, text-sm, text-base ou text-lg nos campos: são os tamanhos que a regra do index.css cobre.')
})

test('topo do painel no celular: título inteiro e botões de 44 px (Dia 11)', () => {
  const arquivo = 'components/layout/DashboardLayout.jsx'
  const fonte = semComentarios(readFileSync(join(PASTA_SRC, arquivo), 'utf8')).replace(/\r\n/g, '\n')
  const inicio = fonte.indexOf('<header'), fim = fonte.indexOf('</header>')
  assert.ok(inicio >= 0 && fim > inicio, `${arquivo}: não achei o <header>`)
  const topo = fonte.slice(inicio, fim)
  const tags = tagsDeAbertura(topo)

  // 1) O título quebra em até 2 linhas, em vez de sumir atrás de "..."
  const titulo = tags.find(t => t.tag === 'h1')
  assert.ok(titulo, `${arquivo}: falta o <h1> do título`)
  assert.doesNotMatch(titulo.atributos, /\btruncate\b/, 'Título com truncate: no celular ele é cortado com "...".')
  assert.match(titulo.atributos, /\bline-clamp-2\b/, 'Use line-clamp-2 no título: ele quebra em até 2 linhas.')

  // 2) Todo botão do topo tem 44 × 44 px no celular e em tela de toque. Só contam as classes sem "sm:",
  //    "lg:", "mouse:" etc., que são as que valem no celular. p-3 serve porque o ícone do menu tem 20 px (12 + 20 + 12).
  const soCelular = a => a.replace(/(^|\s)(sm|md|lg|xl|2xl|mouse):\S+/g, ' ')
  const tem44 = a => (/\bw-11\b/.test(a) && /\bh-11\b/.test(a)) || /(^|\s)p-3(\s|$)/.test(a)
  const pequenos = tags
    .filter(t => t.tag === 'button' && !tem44(soCelular(t.atributos)))
    .map(t => `${arquivo}: <button ${(t.atributos.match(/aria-label="[^"]*"/) || ['sem nome'])[0]}>`)
  assert.deepEqual(pequenos, [], 'No celular, use w-11 h-11 (ou p-3 em volta de um ícone de 20 px) e mouse: para voltar ao tamanho de antes.')

  // 3) Tamanho da letra e tema (botões de 28 px) só aparecem no topo a partir de 640 px com mouse;
  //    no celular e em tela de toque, ficam no menu lateral, com botões de 44 px
  for (const controle of ['TamanhoLetraControle', 'TemaSwitch']) {
    assert.match(topo, new RegExp(`<div className="hidden mouse:block"><${controle} /></div>`),
      `${controle} no topo só a partir de 640 px com mouse: envolva com <div className="hidden mouse:block">.`)
  }
  assert.match(fonte, /<TamanhoLetraControle largo \/>/, 'Falta o tamanho da letra com botões de 44 px no menu do celular.')
  assert.match(fonte, /<TemaSwitch toque \/>/, 'Falta o tema com botões de 44 px no menu do celular.')
  const tema = readFileSync(join(PASTA_SRC, 'components/TemaSwitch.jsx'), 'utf8')
  assert.match(tema, /toque \? 'w-11 h-11'/, 'TemaSwitch: com toque, os botões precisam de w-11 h-11 (44 × 44 px).')
})

test('letra e tema com 44 px no canto das telas de entrada no celular (Dia 11)', () => {
  const app = semComentarios(readFileSync(join(PASTA_SRC, 'App.jsx'), 'utf8')).replace(/\r\n/g, '\n')
  const celular = app.match(/<div className="flex items-center gap-2 mouse:hidden">([\s\S]*?)<\/div>/)
  assert.ok(celular, 'App.jsx: falta o bloco do celular e da tela de toque (mouse:hidden) com a letra e o tema das telas de entrada')
  assert.match(celular[1], /<TamanhoLetraControle toque \/>/, 'No celular, use <TamanhoLetraControle toque /> (botões de 44 px).')
  assert.match(celular[1], /<TemaSwitch compacto toque \/>/, 'No celular, use <TemaSwitch compacto toque /> (um botão de 44 px).')
  // E as opções toque dão mesmo 44 × 44 px
  const letra = readFileSync(join(PASTA_SRC, 'components/TamanhoLetraControle.jsx'), 'utf8')
  assert.match(letra, /toque \? 'w-11 h-11'/, 'TamanhoLetraControle: com toque, A− e A+ precisam de w-11 h-11.')
  assert.match(letra, /largo \|\| toque \? 'h-11/, 'TamanhoLetraControle: com toque, o número do meio precisa de h-11.')
  const tema = readFileSync(join(PASTA_SRC, 'components/TemaSwitch.jsx'), 'utf8')
  assert.match(tema, /toque \? 'w-11 h-11' : 'w-8 h-8'/, 'TemaSwitch compacto: com toque, o botão precisa de w-11 h-11.')
})

test('nada passa da tela em 320 px nem no celular deitado (Dia 12)', () => {
  const ler = caminho => semComentarios(readFileSync(join(PASTA_SRC, caminho), 'utf8')).replace(/\r\n/g, '\n')

  // Passos do Agendar (problema 14): abaixo de 360 px, só o nome do passo atual aparece
  // (os outros continuam lidos pelo leitor de tela). Os três nomes juntos passavam 7 px da tela em 320 px.
  const agendar = ler('pages/paciente/AgendarPage.jsx')
  // A regra fica no index.css (passo-so-leitor): a classe max-[359.98px]:sr-only, de antes, nunca era gerada
  assert.match(agendar, /'passo-so-leitor'/,
    'AgendarPage: abaixo de 360 px, esconda (passo-so-leitor) o nome dos passos que não são o atual.')

  const tags = todasAsTags()
  // Janelas (problema 16): o painel logo dentro do fundo escuro (fixed inset-0) tem altura máxima.
  // Ele mesmo ou uma área de dentro rola; sem isso, a janela passa da tela no celular deitado.
  const semAltura = []
  tags.forEach((t, i) => {
    const fundo = /className="[^"]*\bfixed inset-0\b/.test(t.atributos) && !t.atributos.trimEnd().endsWith('/')
    const painel = tags[i + 1]
    if (fundo && painel?.arquivo === t.arquivo && !/(^|[\s"'`])max-h-/.test(painel.atributos))
      semAltura.push(`${t.arquivo}:${painel.linha} <${painel.tag}>`)
  })
  assert.deepEqual(semAltura, [], 'Dê ao painel da janela max-h-[90dvh] e overflow-y-auto, como a janela de Pacientes.')

  // Listas (problema 11): nada de caixa com altura fixa em px e rolagem própria valendo no celular.
  // Com o prefixo lg: (a partir de 1024 px), tudo bem: aí a lista fica ao lado de outro conteúdo.
  const rolagemDentro = tags
    .filter(t => /(^|[\s"'`])overflow-y-auto\b/.test(t.atributos) && /(^|[\s"'`])max-h-\[\d+px\]/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)
  assert.deepEqual(rolagemDentro, [],
    'No celular, a lista cresce e a página rola. Use lg:max-h-[...] lg:overflow-y-auto se precisar de rolagem própria no computador.')

  // Financeiro (problema 15): abaixo de 1024 px, cartão com pelo menos 10rem; mais estreito, o valor do ano não cabe
  const financeiro = ler('pages/profissional/FinanceiroPage.jsx')
  assert.match(financeiro, /grid-cols-\[repeat\(auto-fit,minmax\(max\(min\(100%,10rem\)/,
    'FinanceiroPage: os cartões precisam de pelo menos 10rem de largura abaixo de 1024 px (senão, 1 coluna).')

  // Código de Ética: no celular, o número do artigo fica em cima e a prévia ganha a largura toda
  // (ao lado do número sobravam 112 px de texto em 320 px, e palavras longas passavam da caixa)
  assert.match(ler('pages/profissional/CodigoEticaPage.jsx'), /text-indigo-600 w-full sm:w-24/,
    'CodigoEticaPage: no celular, o número do artigo precisa de w-full (sm:w-24 a partir de 640 px).')

  // Página inicial: os botões do topo descem para outra linha em vez de passar da tela
  assert.match(ler('pages/LandingPage.jsx'), /className="ml-auto flex flex-wrap items-center justify-end/,
    'LandingPage: o grupo de botões do topo precisa de flex-wrap.')
})

test('telas largas: conteúdo com no máximo 72rem e texto longo com no máximo 65 letras de largura (Dia 13)', () => {
  // Conteúdo do painel (problema 13): a margem lateral do <main> centraliza o conteúdo em até 72rem (max-w-6xl)
  const layout = semComentarios(readFileSync(join(PASTA_SRC, 'components/layout/DashboardLayout.jsx'), 'utf8'))
  assert.match(layout, /<main className="[^"]*lg:px-\[max\(1\.25rem,calc\(\(100%_-_72rem\)\/2\)\)\]/,
    'DashboardLayout: o <main> precisa da margem lateral que limita o conteúdo a 72rem em telas largas.')

  // Textos de leitura (problema 12): parágrafo com leading-relaxed é texto longo, e precisa de max-w-prose
  // (cerca de 65 letras de largura, acompanhando o tamanho da letra)
  const semLimite = todasAsTags()
    .filter(t => t.arquivo.startsWith('pages/') && ['p', 'pre'].includes(t.tag))
    .filter(t => /\bleading-relaxed\b/.test(t.atributos) && !/\bmax-w-prose\b/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)
  assert.deepEqual(semLimite, [], 'Texto longo (leading-relaxed) sem max-w-prose: em tela larga, a linha passa de 90 letras.')

  // Parágrafo com largura fixa de max-w-xl (576 px) para cima: com letra pequena, passa de 90 letras por linha.
  // max-w-prose acompanha o tamanho da letra.
  const larguraFixa = todasAsTags()
    .filter(t => t.arquivo.startsWith('pages/') && t.tag === 'p' && /(^|[\s"'`])max-w-([2-7]?xl)\b/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <p>`)
  assert.deepEqual(larguraFixa, [], 'Use max-w-prose no texto, no lugar de max-w-xl, max-w-2xl ou max-w-3xl.')
})

test('nome de pessoa não é cortado com "..." (Dia 13)', () => {
  // Exceções, com o nome inteiro em outro lugar:
  // - o próprio nome de quem entrou, no pé do menu lateral (inteiro nas Configurações);
  // - o bloco da grade da Agenda, que tem a altura da consulta: o nome fica numa linha, e aparece inteiro
  //   ao tocar no bloco (janela da consulta) e na visão Lista. Em 2 linhas, o horário ficava por cima.
  const EXCECOES = ['components/layout/DashboardLayout.jsx', 'components/agenda/GradeAgenda.jsx']
  const cortados = []
  for (const arquivo of arquivosJsx(PASTA_SRC)) {
    const nome = relative(PASTA_SRC, arquivo).split(sep).join('/')
    if (EXCECOES.includes(nome)) continue
    const codigo = semComentarios(readFileSync(arquivo, 'utf8'))
    // className com truncate, e o conteúdo logo depois é um nome ({...nome})
    const achado = /className=(\{`[^`]*`\}|"[^"]*")[^<>]*>\s*\{[^{}]*\bnome\}/g
    let m
    while ((m = achado.exec(codigo))) {
      if (/\btruncate\b/.test(m[1])) cortados.push(`${nome}:${codigo.slice(0, m.index).split('\n').length}`)
    }
  }
  assert.deepEqual(cortados, [], 'Nome de pessoa com truncate: use break-words, e o nome quebra linha e aparece inteiro.')
})

test('botão que abre e fecha uma seção diz se ela está aberta (aria-expanded) (Dia 13)', () => {
  const tags = todasAsTags()
  // Pela convenção das telas, quem abre e fecha seções chama uma função toggle... (toggleTitulo, toggleDoc...)
  const semEstado = tags
    .filter(t => t.tag === 'button' && /onClick=\{[^}]*\btoggle[A-Z]\w*\(/.test(t.atributos) && !/\baria-expanded=/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <button>`)
  assert.deepEqual(semEstado, [], 'Botão que abre e fecha uma seção precisa de aria-expanded={aberta}.')

  // A setinha ▲ ▼ é só desenho: sem aria-hidden, o leitor de tela lê "triângulo preto para cima"
  const setasLidas = []
  for (const arquivo of arquivosJsx(PASTA_SRC)) {
    const codigo = semComentarios(readFileSync(arquivo, 'utf8'))
    for (const m of codigo.matchAll(/<span\b([^>]*)>\{[^{}]*'▲'[^{}]*\}<\/span>/g))
      if (!/aria-hidden="true"/.test(m[1])) setasLidas.push(`${relative(PASTA_SRC, arquivo).split(sep).join('/')}:${codigo.slice(0, m.index).split('\n').length}`)
  }
  assert.deepEqual(setasLidas, [], 'Ponha aria-hidden="true" na setinha ▲ ▼.')
})

test('todo link leva a algum lugar, e os Termos e a Privacidade abrem pelo Cadastro e pela página inicial (Dia 21)', () => {
  const ler = caminho => semComentarios(readFileSync(join(PASTA_SRC, caminho), 'utf8'))
  const tags = todasAsTags()

  // Link morto (problema 5): href="#" não abre nada, e o leitor de tela anuncia um link que não funciona
  const mortos = tags
    .filter(t => /^(a|Link)$/.test(t.tag) && /\b(href|to)=["'{]+#["'}]+/.test(t.atributos))
    .map(t => `${t.arquivo}:${t.linha} <${t.tag}>`)
  assert.deepEqual(mortos, [], 'Link com "#" não leva a lugar nenhum: aponte para a página certa ou use um <button>.')

  // As duas páginas existem, sem login
  const app = ler('App.jsx')
  for (const rota of ['/termos', '/privacidade'])
    assert.match(app, new RegExp(`<Route path="${rota}"\\s+element=\\{<\\w+Page />\\} />`), `App.jsx: falta a rota ${rota}, sem login.`)

  // No Cadastro, os dois textos abrem numa aba nova (na mesma aba, o formulário preenchido se perderia),
  // e o leitor de tela é avisado
  const cadastro = tagsDeAbertura(ler('pages/auth/CadastroPage.jsx')).filter(t => t.tag === 'Link')
  for (const rota of ['/termos', '/privacidade']) {
    const link = cadastro.find(t => t.atributos.includes(`to="${rota}"`))
    assert.ok(link, `CadastroPage: falta o link para ${rota}.`)
    assert.match(link.atributos, /target="_blank"/, `CadastroPage: o link para ${rota} precisa abrir numa aba nova.`)
    assert.match(link.atributos, /rel="noopener noreferrer"/, `CadastroPage: o link para ${rota} precisa de rel="noopener noreferrer".`)
  }
  assert.equal((ler('pages/auth/CadastroPage.jsx').match(/\(abre numa aba nova\)/g) || []).length, 2,
    'CadastroPage: avise o leitor de tela que cada link abre numa aba nova (sr-only).')

  // No rodapé da página inicial, Privacidade, Termos e Contato são links (antes eram <span> que não abriam nada)
  const landing = ler('pages/LandingPage.jsx')
  const rodape = landing.slice(landing.indexOf('<footer'))
  for (const destino of ['/privacidade', '/termos', '/privacidade#contato'])
    assert.ok(rodape.includes(`<Link to="${destino}"`), `LandingPage: o rodapé precisa do link para ${destino}.`)
  assert.doesNotMatch(rodape, /cursor-pointer/, 'LandingPage: texto com cara de link no rodapé (cursor-pointer) precisa ser um <Link>.')
})

test('na Agenda, Compareceu, Faltou e Cancelar usam aria-disabled enquanto o pedido vai ao servidor (Dia 20)', () => {
  // Um botão disabled perde o foco do teclado: quem usa teclado ou leitor de tela fica sem saber onde está.
  // O certo, como no Agendar: aria-disabled={ocupado} e o clique ignorado enquanto ocupado.
  const arquivos = ['pages/profissional/AgendaPage.jsx', 'components/agenda/JanelaConsulta.jsx']
  const botoes = todasAsTags().filter(t => arquivos.includes(t.arquivo) && t.tag === 'button')
  const comDisabled = botoes.filter(t => /(^|\s)disabled=\{/.test(t.atributos)).map(t => `${t.arquivo}:${t.linha} <button>`)
  assert.deepEqual(comDisabled, [], 'Botão disabled perde o foco do teclado. Use aria-disabled={ocupado}.')
  assert.equal(botoes.filter(t => /\baria-disabled=\{ocupado\}/.test(t.atributos)).length, 8) // com Confirmar, desde 22/12
})

test('falha do servidor não parece lista vazia, e a recuperação de senha não finge funcionar (22/12)', () => {
  // Toda tela que lista as consultas mostra o FalhaAoCarregar: sem ele, a API fora do ar virava "0 consultas hoje"
  const semAviso = arquivosJsx(PASTA_SRC)
    .filter(a => /\buseAgendamentos\(\)/.test(readFileSync(a, 'utf8')) && !/<FalhaAoCarregar consulta=/.test(readFileSync(a, 'utf8')))
    .map(a => relative(PASTA_SRC, a).split(sep).join('/'))
  assert.deepEqual(semAviso, [], 'Use <FalhaAoCarregar consulta={...}/> nas telas que listam consultas.')

  const recuperar = semComentarios(readFileSync(join(PASTA_SRC, 'pages/auth/RecuperarSenhaPage.jsx'), 'utf8'))
  assert.match(recuperar, /ainda não está disponível/)
  assert.doesNotMatch(recuperar, /redefinida/i)

  // localStorage.clear() apaga também o tema e a letra: a sessão sai por limparSessao
  const comClear = ['services/api.js', 'context/AuthContext.jsx']
    .filter(a => /localStorage\.clear\(/.test(readFileSync(join(PASTA_SRC, a), 'utf8')))
  assert.deepEqual(comClear, [])
})

test('observações da consulta: o aviso "não escreva nada clínico" está ligado ao campo, e só na tela do profissional (Dia 31)', () => {
  const ler = arquivo => semComentarios(readFileSync(join(PASTA_SRC, arquivo), 'utf8'))
  const tela = ler('components/agenda/ObservacoesDaConsulta.jsx')
  assert.match(tela, /<p id="observacoes-aviso"[^>]*>\s*Não escreva nada clínico/)
  assert.match(tela, /<textarea[\s\S]*?aria-describedby="observacoes-aviso /)
  const quemUsa = arquivosJsx(PASTA_SRC).filter(a => /import ObservacoesDaConsulta/.test(readFileSync(a, 'utf8')))
  assert.deepEqual(quemUsa.map(a => relative(PASTA_SRC, a).split(sep).join('/')), ['components/agenda/JanelaConsulta.jsx'])
})
