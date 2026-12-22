// Observações práticas, na janela da consulta (Dia 31). Só o profissional da consulta vê.
// O aviso "não escreva nada clínico" fica sempre à vista, ligado ao campo (aria-describedby).
import React, { useState } from 'react'
import { useObservacao, useSalvarObservacao } from '../../hooks/useObservacao'
import { mensagemDoErro } from '../../utils/sessao'

const LIMITE = 300 // o mesmo do servidor

// aoMudar(true) quando há texto por salvar: a janela pergunta antes de fechar
export default function ObservacoesDaConsulta({ consultaId, aoMudar }) {
  const { data, error, isPending, isFetching, refetch } = useObservacao(consultaId)
  const { mutateAsync: salvar, isPending: salvando } = useSalvarObservacao(consultaId)
  const [rascunho, setRascunho] = useState(null) // null: ninguém mexeu, vale o que está guardado
  const [recado, setRecado] = useState(null)

  const guardado = data?.texto ?? ''
  const texto = rascunho ?? guardado

  function mudar(novo) {
    setRascunho(novo)
    setRecado(null)
    aoMudar(novo !== guardado)
  }

  async function enviar(e) {
    e.preventDefault()
    if (salvando) return
    try {
      const salva = await salvar(texto)
      setRascunho(null)
      aoMudar(false)
      setRecado({ texto: salva ? 'Observações salvas.' : 'Observações apagadas.' })
    } catch (err) {
      setRecado({ erro: true, texto: mensagemDoErro(err, 'Não foi possível salvar. Seu texto continua aqui: tente de novo.') })
    }
  }

  return (
    <section className="border-t border-gray-100 mt-4 pt-4">
      <h3 id="observacoes-titulo" className="text-sm font-medium text-gray-900">Observações práticas</h3>
      <p id="observacoes-aviso" className="text-xs text-amber-700 mt-1 max-w-prose">
        Não escreva nada clínico aqui: use o Prontuário. Só você vê este campo.
      </p>

      {isPending ? <p className="text-sm text-gray-600 mt-3">Carregando…</p>
      : error ? (
        <div role="alert" className="mt-3">
          <p className="text-sm text-red-600 max-w-prose">{mensagemDoErro(error, 'Não foi possível abrir as observações.')}</p>
          <button type="button" onClick={() => refetch()} className="min-h-[44px] text-sm font-medium text-indigo-600 hover:underline">
            {isFetching ? 'Tentando…' : 'Tentar de novo'}
          </button>
        </div>
      ) : (
        <form onSubmit={enviar} className="mt-2">
          <textarea value={texto} onChange={e => mudar(e.target.value)} readOnly={salvando} rows={3} maxLength={LIMITE}
            aria-labelledby="observacoes-titulo" aria-describedby="observacoes-aviso observacoes-contador"
            placeholder="Ex.: pediu recibo; sala 2"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"/>
          <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
            <span id="observacoes-contador" className="text-xs text-gray-600">{texto.length} de {LIMITE}</span>
            <button type="submit" aria-disabled={salvando}
              className="min-h-[44px] mouse:min-h-[36px] px-4 text-sm font-medium text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-50 aria-disabled:opacity-60 aria-disabled:cursor-wait">
              {salvando ? 'Salvando…' : 'Salvar observações'}
            </button>
          </div>
          <p role={recado?.erro ? 'alert' : 'status'} className={`text-sm max-w-prose ${recado?.erro ? 'text-red-600' : 'text-green-700'}`}>{recado?.texto}</p>
        </form>
      )}
    </section>
  )
}
