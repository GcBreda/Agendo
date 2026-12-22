import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import BotaoFechar from './BotaoFechar'

// Janela sobre a página (22/12), no jeito da JanelaConsulta: a página de trás fica inerte, o foco entra
// na janela e volta para onde estava, e Esc fecha. Clicar fora NÃO fecha: aqui se escreve prontuário, e um
// toque sem querer perderia o texto.
export default function Janela({ titulo, subtitulo, onFechar, children }) {
  const id = useId()
  const painel = useRef(null)
  const fechar = useRef(onFechar)
  fechar.current = onFechar

  useEffect(() => {
    const raiz = document.getElementById('root')
    const anterior = document.activeElement
    raiz?.setAttribute('inert', '')
    ;(painel.current?.querySelector('[data-foco]') || painel.current?.querySelector('button'))?.focus()
    const aoTeclar = e => { if (e.key === 'Escape') fechar.current() }
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      raiz?.removeAttribute('inert')
      anterior?.focus?.()
    }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/40 sm:items-center sm:p-4">
      <div ref={painel} role="dialog" aria-modal="true" aria-labelledby={id}
        className="w-full max-h-[90dvh] overflow-y-auto bg-white rounded-t-2xl sm:max-w-xl sm:rounded-2xl">
        <div className="flex items-start gap-3 px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="flex-1 min-w-0">
            <h2 id={id} className="text-base font-semibold text-gray-900 break-words">{titulo}</h2>
            {subtitulo && <p className="text-sm text-gray-600 mt-0.5 break-words">{subtitulo}</p>}
          </div>
          <BotaoFechar onClick={onFechar} className="-mr-2 -mt-1" />
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body
  )
}
