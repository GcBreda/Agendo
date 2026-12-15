// Teste visual "Fundo pastel" (11/12/2026), na aba Testes da página inicial.
// Prints das 20 telas do tema claro com o fundo da página na cor atual e em oito tons pastel,
// no computador e no celular. Só imagens: nada aqui muda o sistema nem chama a API.
//
// Duas formas de comparar:
// - "Uma tela, todas as cores": a mesma tela nas nove cores, lado a lado;
// - "Uma cor, todas as telas": o sistema inteiro numa cor só.
// Tocar num print abre a janela grande; Anterior e Próximo (ou as setas do teclado) passam para o
// print seguinte da mesma grade, que é o jeito mais fácil de ver a diferença entre as cores.
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import CabecalhoTestes, { ANEL_DE_FOCO } from './CabecalhoTestes'
import {
  TELAS_DO_FUNDO, CORES_DO_FUNDO, CINZA_DO_TEXTO,
  caminhoDoPrint, itensDaGrade, darAVolta, contraste, descreverContraste,
} from '../../utils/testesVisuais'

// Botão de uma escolha (modo e aparelho): o escolhido fica em índigo, com aria-pressed para o leitor de tela
const botaoDeEscolha = escolhido =>
  `min-h-[44px] px-4 text-sm transition-colors ${ANEL_DE_FOCO} ${escolhido ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`

// Barras do contraste: escala de 3,5 a 5:1, para a diferença entre as cores aparecer
const posicaoNaEscala = valor => `${Math.max(0, Math.min(100, ((valor - 3.5) / 1.5) * 100))}%`

export default function TesteFundoPastelPage() {
  const [modo, setModo]         = useState('tela')       // 'tela' ou 'cor'
  const [aparelho, setAparelho] = useState('computador') // 'computador' ou 'celular'
  const [telaId, setTelaId]     = useState('prof-visao-geral')
  const [corId, setCorId]       = useState('lavanda')
  const [aberto, setAberto]     = useState(null)         // posição do print na janela grande

  const itens = itensDaGrade(modo, telaId, corId)
  const tela = itens[0].tela
  const cor = itens[0].cor
  const celular = aparelho === 'celular'

  function mudarTela(passo) {
    const atual = TELAS_DO_FUNDO.findIndex(t => t.id === telaId)
    setTelaId(TELAS_DO_FUNDO[darAVolta(atual, passo, TELAS_DO_FUNDO.length)].id)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <CabecalhoTestes />

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
        <Link to="/testes" className={`inline-flex items-center min-h-[44px] mouse:min-h-0 text-sm text-indigo-600 hover:underline rounded ${ANEL_DE_FOCO}`}>
          ← Todos os testes
        </Link>
        <h1 className="mt-2 text-2xl sm:text-3xl font-semibold text-gray-900">Fundo pastel</h1>
        <p className="mt-1 text-sm text-gray-600">Teste de 11/12/2026</p>
        <p className="mt-3 text-gray-700 max-w-prose">
          As 20 telas do tema claro com o fundo da página na cor atual e em oito tons pastel. Todos têm a
          mesma claridade: muda só o tom. Cartões, menu, cabeçalho e campos continuam brancos.
          Qual combina mais com o Agendô? Conte ao grupo a sua preferida.
        </p>
        <p className="mt-2 text-sm text-gray-600 max-w-prose">
          Os prints são da versão em desenvolvimento, mais nova que este site, por isso algumas telas
          aparecem diferentes aqui. Todos os dados são fictícios.
        </p>

        {/* Como comparar e em qual aparelho */}
        <div className="mt-6 flex flex-wrap gap-3">
          <div role="group" aria-label="Como comparar" className="flex rounded-lg border border-gray-200 overflow-hidden">
            <button type="button" aria-pressed={modo === 'tela'} onClick={() => setModo('tela')} className={botaoDeEscolha(modo === 'tela')}>
              Uma tela, todas as cores
            </button>
            <button type="button" aria-pressed={modo === 'cor'} onClick={() => setModo('cor')} className={`border-l border-gray-200 ${botaoDeEscolha(modo === 'cor')}`}>
              Uma cor, todas as telas
            </button>
          </div>
          <div role="group" aria-label="Aparelho" className="flex rounded-lg border border-gray-200 overflow-hidden">
            <button type="button" aria-pressed={!celular} onClick={() => setAparelho('computador')} className={botaoDeEscolha(!celular)}>
              Computador
            </button>
            <button type="button" aria-pressed={celular} onClick={() => setAparelho('celular')} className={`border-l border-gray-200 ${botaoDeEscolha(celular)}`}>
              Celular
            </button>
          </div>
        </div>

        {/* Qual tela (no modo "tela") ou qual cor (no modo "cor") */}
        {modo === 'tela' ? (
          <div className="mt-4 flex items-center gap-2 max-w-xl">
            <label htmlFor="tela-do-teste" className="text-sm text-gray-600">Tela</label>
            <button type="button" onClick={() => mudarTela(-1)} aria-label="Tela anterior"
              className={`w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 ${ANEL_DE_FOCO}`}>
              <span aria-hidden="true">‹</span>
            </button>
            <select id="tela-do-teste" value={telaId} onChange={e => setTelaId(e.target.value)}
              className="flex-1 min-w-0 min-h-[44px] px-3 text-base text-gray-900 bg-white border border-gray-200 rounded-lg">
              {TELAS_DO_FUNDO.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
            <button type="button" onClick={() => mudarTela(1)} aria-label="Próxima tela"
              className={`w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 ${ANEL_DE_FOCO}`}>
              <span aria-hidden="true">›</span>
            </button>
          </div>
        ) : (
          <div role="group" aria-label="Cor do fundo" className="mt-4 flex flex-wrap gap-2">
            {CORES_DO_FUNDO.map(c => (
              <button key={c.id} type="button" aria-pressed={c.id === corId} onClick={() => setCorId(c.id)}
                className={`inline-flex items-center gap-2 min-h-[44px] pl-2 pr-3.5 rounded-full border text-sm text-gray-900 ${ANEL_DE_FOCO}
                  ${c.id === corId ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500 font-medium' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>
                <span className="w-6 h-6 rounded-full border border-gray-300" style={{ backgroundColor: c.hex }} aria-hidden="true" />
                {c.nome}
              </button>
            ))}
          </div>
        )}

        <p className="mt-5 text-sm text-gray-600 max-w-prose" aria-live="polite">
          {modo === 'tela'
            ? `${tela.nome} nas nove cores. Toque num print para ver grande e passar de uma cor para a outra.`
            : `As 20 telas com o fundo ${cor.nome} (${cor.hex}). Toque num print para ver grande.`}
        </p>

        {/* Os prints */}
        <ul className={`mt-3 grid gap-x-4 gap-y-6 ${celular ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
          {itens.map((item, i) => {
            const { baixo, texto } = descreverContraste(contraste(CINZA_DO_TEXTO, item.cor.hex))
            return (
              <li key={`${aparelho}-${item.tela.id}-${item.cor.id}`}>
                <button type="button" onClick={() => setAberto(i)} data-print={i}
                  aria-label={`Ver grande: ${item.tela.nome}, fundo ${item.cor.nome}`}
                  className={`block w-full overflow-hidden rounded-lg border border-gray-200 bg-white cursor-zoom-in ${ANEL_DE_FOCO}`}>
                  <img src={caminhoDoPrint(aparelho, item.tela.id, item.cor.id)} alt="" loading="lazy" decoding="async"
                    className={`block w-full object-cover object-top ${celular ? 'aspect-[390/844]' : 'aspect-[1366/768]'}`} />
                </button>
                {modo === 'tela' ? (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span className="w-4 h-4 rounded-full border border-gray-300" style={{ backgroundColor: item.cor.hex }} aria-hidden="true" />
                    <span className="font-medium text-gray-900">{item.cor.nome}</span>
                    <span className="text-gray-600">{item.cor.hex}</span>
                    <span className={`basis-full text-xs ${baixo ? 'text-amber-800' : 'text-gray-600'}`}>Texto cinza: {texto}</span>
                  </p>
                ) : (
                  <p className="mt-2 text-sm font-medium text-gray-900">{item.tela.nome}</p>
                )}
              </li>
            )
          })}
        </ul>

        {/* O que levar em conta na escolha e como os prints foram feitos */}
        <section className="mt-12 pt-8 border-t border-gray-200 grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">O texto cinza direto sobre o fundo perde contraste</h2>
            <p className="mt-2 text-sm text-gray-700 max-w-prose">
              Contraste é a diferença de claridade entre o texto e o fundo. Para texto pequeno, o mínimo
              recomendado é 4,5:1. Algumas telas têm texto cinza direto sobre o fundo, como o período e a
              legenda da Agenda: ele tem 4,6:1 no fundo atual e cai para 4,2 a 4,4:1 nos tons pastel.
              Seja qual for a cor escolhida, esse texto passa para um cinza um pouco mais escuro.
            </p>
            <div className="mt-4 grid gap-2 max-w-xl">
              {CORES_DO_FUNDO.map(c => {
                const valor = contraste(CINZA_DO_TEXTO, c.hex)
                return (
                  <div key={c.id} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                    <span className="flex items-center gap-2 text-gray-700">
                      <span className="w-4 h-4 rounded-full border border-gray-300" style={{ backgroundColor: c.hex }} aria-hidden="true" />
                      {c.nome}
                    </span>
                    <span className="relative h-3 rounded-full bg-gray-100" aria-hidden="true">
                      <span className="absolute inset-y-0 left-0 rounded-full"
                        style={{ width: posicaoNaEscala(valor), backgroundColor: valor >= 4.5 ? '#4F46E5' : '#D97706' }} />
                      <span className="absolute -inset-y-1 w-0.5 text-gray-900" style={{ left: posicaoNaEscala(4.5), backgroundColor: 'currentColor' }} />
                    </span>
                    <span className="text-right tabular-nums text-gray-900">{valor.toFixed(1).replace('.', ',')}</span>
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-gray-600 max-w-prose">Contraste do texto cinza sobre cada fundo, numa escala de 3,5 a 5:1. O traço marca 4,5:1.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Como os prints foram feitos</h2>
            <p className="mt-2 text-sm text-gray-700 max-w-prose">
              Em 11/12/2026, por um navegador automático, com os dados fictícios do banco de teste. Antes de
              cada print, a cor do fundo foi trocada só naquele navegador: o código do Agendô não mudou.
            </p>
            <p className="mt-2 text-sm text-gray-700 max-w-prose">
              Computador: 1366 × 768 px. Celular: 390 × 844 px. As telas sem login aparecem inteiras; as do
              painel, só a parte que cabe na tela. Paciente: Fernanda Lima. Profissional: Dra. Ana Melo.
            </p>
          </div>
        </section>
      </main>

      {aberto !== null && (
        <JanelaDoPrint itens={itens} indice={aberto} aparelho={aparelho} onMudar={setAberto} onFechar={() => setAberto(null)} />
      )}
    </div>
  )
}

// Janela grande de um print. Segue o jeito das outras janelas do Agendô (JanelaConsulta, TutorialComoUsar):
// é desenhada fora do #root (createPortal) e o #root fica "inert" enquanto ela está aberta, então a página
// de trás não recebe clique, Tab nem leitor de tela. Esc, Fechar ou um toque fora fecham a janela;
// as setas do teclado passam de print. Ao fechar, o foco volta para o print que estava aberto.
function JanelaDoPrint({ itens, indice, aparelho, onMudar, onFechar }) {
  const fecharRef = useRef(null)
  const indiceRef = useRef(indice)
  indiceRef.current = indice
  const item = itens[indice]
  const passar = passo => onMudar(darAVolta(indice, passo, itens.length))

  useEffect(() => {
    const raiz = document.getElementById('root')
    raiz?.setAttribute('inert', '')
    fecharRef.current?.focus()
    return () => {
      raiz?.removeAttribute('inert')
      document.querySelector(`[data-print="${indiceRef.current}"]`)?.focus()
    }
  }, [])

  useEffect(() => {
    const aoTeclar = e => {
      if (e.key === 'Escape') onFechar()
      if (e.key === 'ArrowLeft') { e.preventDefault(); passar(-1) }
      if (e.key === 'ArrowRight') { e.preventDefault(); passar(1) }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  })

  // Já baixa o print de antes e o de depois, para a troca ser na hora
  useEffect(() => {
    for (const passo of [-1, 1]) {
      const vizinho = itens[darAVolta(indice, passo, itens.length)]
      new Image().src = caminhoDoPrint(aparelho, vizinho.tela.id, vizinho.cor.id)
    }
  }, [indice, itens, aparelho])

  const botao = `min-h-[44px] px-3 text-sm text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 ${ANEL_DE_FOCO}`

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/70 p-2 sm:p-6" onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-labelledby="janela-print-titulo"
        className="w-full max-w-6xl max-h-full flex flex-col bg-white rounded-xl overflow-hidden"
        onClick={e => e.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-gray-200">
          <span className="w-5 h-5 rounded-full border border-gray-300 flex-shrink-0" style={{ backgroundColor: item.cor.hex }} aria-hidden="true" />
          <h2 id="janela-print-titulo" className="flex-1 min-w-[10rem] text-sm sm:text-base font-semibold text-gray-900">
            {item.tela.nome} · {item.cor.nome}
          </h2>
          <span className="text-xs text-gray-600 tabular-nums">{item.cor.hex} · {indice + 1} de {itens.length}</span>
          <button type="button" onClick={() => passar(-1)} className={botao}><span aria-hidden="true">‹ </span>Anterior</button>
          <button type="button" onClick={() => passar(1)} className={botao}>Próximo<span aria-hidden="true"> ›</span></button>
          <button type="button" ref={fecharRef} onClick={onFechar} className={botao}>Fechar</button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto bg-gray-100">
          <img src={caminhoDoPrint(aparelho, item.tela.id, item.cor.id)} alt={`${item.tela.nome}, fundo ${item.cor.nome}`}
            className={`block mx-auto w-full ${aparelho === 'celular' ? 'max-w-[390px]' : ''}`} />
        </div>
      </div>
    </div>,
    document.body
  )
}
