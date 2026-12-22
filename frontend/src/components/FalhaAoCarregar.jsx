import React from 'react'

// Aviso de que os dados não vieram do servidor (22/12). Sem ele, uma falha parecia agenda vazia:
// "Você tem 0 consultas hoje", e o psicólogo podia achar que estava livre.
//
// consulta: o que o useQuery devolve. Dois casos:
// - nunca carregou: a tela mostra só este aviso, no lugar dos números e das listas;
// - já tinha carregado e a atualização falhou: os dados de antes continuam, com o aviso em cima.
export default function FalhaAoCarregar({ consulta, oQue }) {
  if (!consulta.isError) return null
  const temDados = consulta.data !== undefined
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4">
      <div className="min-w-0 flex-[1_1_14rem]">
        <p className="text-sm font-medium text-red-700">
          {temDados ? `Não foi possível atualizar ${oQue}` : `Não foi possível carregar ${oQue}`}
        </p>
        <p className="text-sm text-gray-700 mt-0.5 max-w-prose">
          {temDados
            ? 'O que aparece abaixo pode estar desatualizado.'
            : `${oQue === 'as consultas' ? 'Isso não quer dizer que não há nada marcado. ' : ''}Confira a conexão e tente de novo.`}
        </p>
      </div>
      <button type="button" onClick={() => { if (!consulta.isFetching) consulta.refetch() }} aria-disabled={consulta.isFetching}
        className="min-h-[44px] px-4 text-sm font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-100 aria-disabled:opacity-60 aria-disabled:cursor-wait">
        {consulta.isFetching ? 'Tentando…' : 'Tentar de novo'}
      </button>
    </div>
  )
}

// true quando não há nada para mostrar: nem os dados de agora, nem os de antes
export const semDados = consulta => consulta.isError && consulta.data === undefined
