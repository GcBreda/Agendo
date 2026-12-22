// Janela que abre ao tocar numa consulta da grade: o resumo da consulta e o que dá para fazer com ela.
// Antes do horário: cancelar. Depois do horário: registrar se o paciente compareceu ou faltou.
// Realizada, falta e cancelada não têm mais ação.
//
// Segue o mesmo jeito da janela do tutorial (TutorialComoUsar.jsx):
// - é desenhada fora do #root (createPortal), e o #root fica "inert" enquanto ela está aberta:
//   a página de trás não recebe clique, Tab nem leitor de tela;
// - Esc, o botão Fechar ou um toque fora fecham a janela, e o foco volta para o bloco da consulta.

import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import BotaoFechar from '../BotaoFechar'
import { paraHora, descreverDia } from '../../utils/agendaGrade'
import { formatarReais } from '../../utils/formato'

export default function JanelaConsulta({ consulta, rotulos, podeRegistrar, podeConfirmar, podeCancelar, ocupado, onCompareceu, onFaltou, onConfirmar, onCancelar, onFechar }) {
  const fecharRef = useRef(null)

  // Ao abrir: a página fica inerte e o foco vai para "Fechar". Ao fechar: tudo volta como estava.
  useEffect(() => {
    const raiz = document.getElementById('root')
    const anterior = document.activeElement
    raiz?.setAttribute('inert', '')
    fecharRef.current?.focus()
    return () => {
      raiz?.removeAttribute('inert')
      anterior?.focus?.()
    }
  }, [])

  useEffect(() => {
    const aoTeclar = e => { if (e.key === 'Escape') onFechar() }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [onFechar])

  const status = rotulos.status(consulta)
  const linhas = [
    ['Dia', descreverDia(consulta.dia)],
    ['Horário', `${paraHora(consulta.inicio)} às ${paraHora(consulta.fim)} (${consulta.fim - consulta.inicio} min)`],
    ['Tipo', rotulos.tipo(consulta)],
    ['Valor', formatarReais(consulta.valor) || '—'],
  ]

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/40 sm:items-center sm:p-4" onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-labelledby="janela-consulta-titulo"
        className="w-full max-h-[90dvh] overflow-y-auto bg-white rounded-t-2xl sm:max-w-sm sm:rounded-2xl"
        onClick={e => e.stopPropagation()}>

        <div className="flex items-start gap-3 px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="flex-1 min-w-0">
            <h2 id="janela-consulta-titulo" className="text-base font-semibold text-gray-900 break-words">
              {consulta.paciente?.usuario?.nome}
            </h2>
            <span className={`inline-block mt-1 text-xs px-2.5 py-1 rounded-full font-medium ${status.etiqueta}`}>
              {status.nome}
            </span>
          </div>
          <BotaoFechar ref={fecharRef} onClick={onFechar} className="-mr-2 -mt-1" />
        </div>

        <dl className="px-5 py-3 divide-y divide-gray-100">
          {linhas.map(([nome, valor]) => (
            <div key={nome} className="py-2 flex gap-4">
              <dt className="w-16 flex-shrink-0 text-sm text-gray-500">{nome}</dt>
              <dd className="text-sm text-gray-900">{valor}</dd>
            </div>
          ))}
        </dl>

        {/* Depois do horário: a pergunta da presença, com as duas respostas */}
        {podeRegistrar && (
          <div className="px-5 pb-5 pt-1">
            <p id="janela-consulta-presenca" className="text-sm font-medium text-gray-900 mb-2">O paciente compareceu?</p>
            <div role="group" aria-labelledby="janela-consulta-presenca" className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={onCompareceu} aria-disabled={ocupado}
                className="min-h-[44px] flex-1 text-sm font-medium text-green-700 border border-green-200 rounded-lg hover:bg-green-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
                Compareceu
              </button>
              <button type="button" onClick={onFaltou} aria-disabled={ocupado}
                className="min-h-[44px] flex-1 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 aria-disabled:opacity-50 aria-disabled:cursor-wait">
                Faltou
              </button>
            </div>
          </div>
        )}

        {/* Antes do horário: confirmar (só a pendente) ou cancelar */}
        {podeCancelar && (
          <div className="px-5 pb-5 pt-1 flex flex-col gap-2">
            {podeConfirmar && (
              <button type="button" onClick={onConfirmar} aria-disabled={ocupado}
                className="min-h-[44px] w-full text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 aria-disabled:opacity-50 aria-disabled:cursor-wait">
                Confirmar consulta
              </button>
            )}
            <button type="button" onClick={onCancelar} aria-disabled={ocupado}
              className="min-h-[44px] w-full text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
              Cancelar consulta
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
