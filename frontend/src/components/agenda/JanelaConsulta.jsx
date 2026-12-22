// Janela que abre ao tocar numa consulta da Agenda: o resumo, as observações práticas e o que dá para fazer.
// Antes do horário: confirmar ou cancelar. Depois: registrar se o paciente compareceu ou faltou.
// Realizada, falta e cancelada não têm mais ação.
// Desde o Dia 31 usa a Janela comum: Esc e o ✕ fecham, e um toque fora não fecha, porque aqui se escreve.

import React, { useRef } from 'react'
import Janela from '../Janela'
import ResumoDaConsulta from '../ResumoDaConsulta'
import ObservacoesDaConsulta from './ObservacoesDaConsulta'
import { useMeuPerfilProfissional } from '../../hooks/useMeuPerfil'
import { localEmTexto } from '../../utils/endereco'

export default function JanelaConsulta({ consulta, rotulos, podeRegistrar, podeConfirmar, podeCancelar, ocupado, onCompareceu, onFaltou, onConfirmar, onCancelar, onFechar }) {
  const perfil = useMeuPerfilProfissional(true)
  const porSalvar = useRef(false)

  // Fechar e as ações tiram a janela da tela: com observações por salvar, pergunta antes
  const saindo = acao => () => {
    if (porSalvar.current && !window.confirm('As observações não foram salvas. Continuar sem salvar?')) return
    acao()
  }

  return (
    <Janela titulo={consulta.paciente?.usuario?.nome} onFechar={saindo(onFechar)}>
      <ResumoDaConsulta consulta={consulta} status={rotulos.status(consulta)}
        local={perfil.isPending ? 'Carregando…' : localEmTexto(perfil.data)}/>

      <ObservacoesDaConsulta consultaId={consulta.id} aoMudar={sujo => { porSalvar.current = sujo }}/>

      {/* Depois do horário: a pergunta da presença, com as duas respostas */}
      {podeRegistrar && (
        <div className="border-t border-gray-100 mt-4 pt-4">
          <p id="janela-consulta-presenca" className="text-sm font-medium text-gray-900 mb-2">O paciente compareceu?</p>
          <div role="group" aria-labelledby="janela-consulta-presenca" className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={saindo(onCompareceu)} aria-disabled={ocupado}
              className="min-h-[44px] flex-1 text-sm font-medium text-green-700 border border-green-200 rounded-lg hover:bg-green-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
              Compareceu
            </button>
            <button type="button" onClick={saindo(onFaltou)} aria-disabled={ocupado}
              className="min-h-[44px] flex-1 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 aria-disabled:opacity-50 aria-disabled:cursor-wait">
              Faltou
            </button>
          </div>
        </div>
      )}

      {/* Antes do horário: confirmar (só a pendente) ou cancelar */}
      {podeCancelar && (
        <div className="border-t border-gray-100 mt-4 pt-4 flex flex-col gap-2 sm:flex-row-reverse">
          {podeConfirmar && (
            <button type="button" onClick={saindo(onConfirmar)} aria-disabled={ocupado}
              className="min-h-[44px] flex-1 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 aria-disabled:opacity-50 aria-disabled:cursor-wait">
              Confirmar consulta
            </button>
          )}
          <button type="button" onClick={saindo(onCancelar)} aria-disabled={ocupado}
            className="min-h-[44px] flex-1 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
            Cancelar consulta
          </button>
        </div>
      )}
    </Janela>
  )
}
