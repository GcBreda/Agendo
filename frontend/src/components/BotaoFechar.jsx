import React, { forwardRef } from 'react'

// Botão ✕ das janelas.
// - aria-label="Fechar": o ✕ sozinho não diz nada ao leitor de tela, que falaria só "botão".
// - 44 × 44 px (w-11 h-11): área mínima confortável para o dedo no celular. Quem usa passa margens
//   negativas em className (por exemplo, "-mr-2") para o ✕ ficar no mesmo lugar, mesmo com a área maior.
// - forwardRef: a janela pode pôr o foco neste botão quando abre (a JanelaConsulta da Agenda faz isso).
const BotaoFechar = forwardRef(function BotaoFechar({ onClick, className = '' }, ref) {
  return (
    <button ref={ref} type="button" onClick={onClick} aria-label="Fechar" title="Fechar"
      className={`w-11 h-11 flex flex-shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100
        focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${className}`}>
      <svg className="h-3.5 w-3.5" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  )
})

export default BotaoFechar
