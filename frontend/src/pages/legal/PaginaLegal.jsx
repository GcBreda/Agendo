// Página pública de texto legal (Termos de Uso e Política de Privacidade, Dia 21).
// Não precisa de login: abre pelo Cadastro (numa aba nova, para o formulário não se perder) e pelo
// rodapé da página inicial. O texto vem de conteudoLegal.js; as pendências ([A DEFINIR ...]) aparecem
// destacadas, para ninguém tomar o rascunho por texto final.
import React, { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { VERSAO, AVISO_RASCUNHO, partesDoTexto } from './conteudoLegal'

const ANEL_DE_FOCO = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2'

function Texto({ texto }) {
  return partesDoTexto(texto).map((parte, i) => parte.pendente
    ? <mark key={i} className="bg-amber-100 text-amber-800 rounded px-0.5">{parte.texto}</mark>
    : <React.Fragment key={i}>{parte.texto}</React.Fragment>)
}

export default function PaginaLegal({ pagina, outra }) {
  const { hash } = useLocation()

  // Título da aba do navegador e o pulo para a seção do endereço (/privacidade#contato, pelo rodapé)
  useEffect(() => {
    document.title = `${pagina.titulo} · Agendô`
    const alvo = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (alvo) alvo.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash, pagina.titulo])

  return (
    // py-16: deixa livre o canto de cima, onde ficam os botões de letra e de tema
    <div className="min-h-screen bg-gray-50 px-4 py-16">
      <main className="max-w-3xl mx-auto bg-white border border-gray-200 rounded-2xl p-5 sm:p-9">
        <Link to="/" className={`inline-flex items-center gap-2 min-h-[44px] mouse:min-h-0 rounded-lg ${ANEL_DE_FOCO}`}>
          <span className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center" aria-hidden="true">
            <svg className="w-4 h-4 text-white" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="5.5" stroke="white" strokeWidth="1.2" opacity=".4"/>
              <path d="M8 5v3l2 1.5" stroke="white" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
          </span>
          <span className="text-lg font-medium text-gray-900">Agend<span className="text-indigo-600">ô</span></span>
          <span className="sr-only">: página inicial</span>
        </Link>

        <h1 className="mt-6 text-2xl font-semibold text-gray-900">{pagina.titulo}</h1>
        <p className="mt-1 text-sm text-gray-500">{VERSAO}</p>

        <div role="note" className="mt-5 max-w-prose rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong className="font-semibold">Rascunho em revisão.</strong> <Texto texto={AVISO_RASCUNHO} />
        </div>

        <p className="mt-5 max-w-prose text-base text-gray-700 leading-relaxed">{pagina.resumo}</p>

        {pagina.secoes.map(secao => (
          <section key={secao.id} id={secao.id} aria-labelledby={`titulo-${secao.id}`} className="mt-8 scroll-mt-6">
            <h2 id={`titulo-${secao.id}`} className="text-lg font-semibold text-gray-900">{secao.titulo}</h2>
            {secao.blocos.map((bloco, i) => typeof bloco === 'string'
              ? <p key={i} className="mt-3 max-w-prose text-base text-gray-700 leading-relaxed"><Texto texto={bloco} /></p>
              : (
                <ul key={i} className="mt-3 max-w-prose list-disc pl-5 space-y-2 text-base text-gray-700 leading-relaxed">
                  {bloco.lista.map((item, j) => <li key={j}><Texto texto={item} /></li>)}
                </ul>
              ))}
          </section>
        ))}

        <div className="mt-10 pt-6 border-t border-gray-100 flex flex-wrap gap-x-6 gap-y-1">
          <Link to={outra.rota} className={`inline-flex items-center min-h-[44px] mouse:min-h-0 text-sm text-indigo-600 hover:underline rounded ${ANEL_DE_FOCO}`}>
            {outra.titulo}
          </Link>
          <Link to="/" className={`inline-flex items-center min-h-[44px] mouse:min-h-0 text-sm text-indigo-600 hover:underline rounded ${ANEL_DE_FOCO}`}>
            Voltar para a página inicial
          </Link>
        </div>
      </main>
    </div>
  )
}
