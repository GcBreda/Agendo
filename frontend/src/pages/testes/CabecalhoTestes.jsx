// Cabeçalho das páginas da aba Testes. É o mesmo da página inicial, com o logo levando de volta a ela.
import React from 'react'
import { Link } from 'react-router-dom'
import TemaSwitch from '../../components/TemaSwitch'

export const ANEL_DE_FOCO = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2'

export default function CabecalhoTestes() {
  return (
    <nav className="bg-white border-b border-gray-100 px-4 sm:px-8 min-h-14 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <Link to="/" className={`flex items-center gap-2 flex-shrink-0 min-h-[44px] rounded-lg ${ANEL_DE_FOCO}`}>
        <span className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center" aria-hidden="true">
          <svg className="w-4 h-4 text-white" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="5.5" stroke="white" strokeWidth="1.2" opacity=".4"/>
            <path d="M8 5v3l2 1.5" stroke="white" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
        </span>
        <span className="text-base font-medium text-gray-900">Agend<span className="text-indigo-600">ô</span></span>
      </Link>
      <div className="ml-auto flex items-center gap-2 sm:gap-4">
        <Link to="/testes" className={`inline-flex items-center min-h-[44px] mouse:min-h-0 px-1 text-sm text-gray-600 hover:underline rounded ${ANEL_DE_FOCO}`}>
          Testes
        </Link>
        <span className="mouse:hidden"><TemaSwitch compacto toque /></span>
        <span className="hidden mouse:block"><TemaSwitch /></span>
        <Link to="/login" className="inline-flex items-center min-h-[44px] mouse:min-h-0 whitespace-nowrap text-sm text-gray-700 border border-gray-200 px-3 sm:px-4 py-2 rounded-lg hover:bg-gray-50">Entrar</Link>
      </div>
    </nav>
  )
}
