// Aba "Testes" da página inicial: comparações de aparência para o grupo ver e opinar pelo link do site,
// sem instalar nada e sem entrar no GitHub. Não precisa de login e não chama a API: são só prints
// com dados fictícios, guardados em public/testes-visuais. Nada aqui muda o sistema.
// A lista vem de TESTES (utils/testesVisuais.js), do teste mais novo para o mais antigo.
import React from 'react'
import { Link } from 'react-router-dom'
import CabecalhoTestes, { ANEL_DE_FOCO } from './CabecalhoTestes'
import { TESTES } from '../../utils/testesVisuais'

export default function TestesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <CabecalhoTestes />
      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">Testes visuais</h1>
        <p className="mt-2 text-gray-600 max-w-prose">
          Comparações de aparência para o grupo ver e opinar antes de mudar o sistema. São só prints,
          com dados fictícios: nada aqui muda o Agendô.
        </p>

        <ul className="mt-8 grid gap-5 sm:grid-cols-2">
          {TESTES.map(teste => (
            <li key={teste.id}>
              <Link to={teste.rota}
                className={`block h-full min-h-[44px] bg-white border border-gray-200 rounded-xl overflow-hidden hover:bg-gray-50 ${ANEL_DE_FOCO}`}>
                <img src={teste.capa} alt="" className="block w-full aspect-[12/7] object-cover border-b border-gray-100" />
                <span className="block p-4">
                  <span className="block text-xs text-gray-500">{teste.data}</span>
                  <span className="block mt-0.5 text-base font-semibold text-gray-900">{teste.titulo}</span>
                  <span className="block mt-1 text-sm text-gray-600">{teste.resumo}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
