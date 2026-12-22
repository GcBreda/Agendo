import React, { useState } from 'react'
import FalhaAoCarregar, { semDados } from './FalhaAoCarregar'
import { useConsentimento, useDecidirConsentimento } from '../hooks/useConsentimento'
import { mensagemDoErro } from '../utils/sessao'

const quando = iso => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })

// Configurações > Prontuário (só do paciente): o termo, a situação de agora e o botão de aceitar ou revogar
export default function PainelConsentimento() {
  const consulta = useConsentimento()
  const { mutate, isPending, isSuccess } = useDecidirConsentimento()
  const [erro, setErro] = useState('')
  const { data } = consulta

  if (semDados(consulta)) return <FalhaAoCarregar consulta={consulta} oQue="o termo"/>
  if (!data) return <p role="status" className="text-sm text-gray-600">Carregando o termo…</p>
  const { valido, ultimo, termo } = data

  function decidir(aceitar) {
    if (isPending) return
    if (!aceitar && !window.confirm('Revogar o aceite? O profissional deixa de ler e de escrever no seu prontuário no Agendô. O que já foi escrito continua guardado pelo prazo do termo.')) return
    setErro('')
    mutate({ aceitar, versao: termo.versao }, { onError: err => setErro(mensagemDoErro(err, 'Não foi possível salvar. Tente de novo.')) })
  }

  const situacao = valido ? `Aceito em ${quando(ultimo.aceitoEm)} (versão ${ultimo.versaoTermo}).`
    : ultimo ? `Revogado em ${quando(ultimo.revogadoEm)}.` : 'Você ainda não aceitou.'

  return (
    <section aria-labelledby="titulo-consentimento" className="bg-white border border-gray-200 rounded-xl p-5">
      <h3 id="titulo-consentimento" className="text-base font-medium text-gray-900">{termo.titulo}</h3>
      <p className="text-sm text-gray-600 mt-1 max-w-prose">Versão {termo.versao}, rascunho. Ainda não passou por revisão jurídica e não vale para dados reais.</p>
      <div className="mt-4 space-y-3">
        {termo.paragrafos.map(p => <p key={p} className="text-sm text-gray-800 leading-relaxed max-w-prose">{p}</p>)}
      </div>
      <p role="status" className={`mt-5 text-sm font-medium ${valido ? 'text-green-700' : 'text-gray-800'}`}>
        {isSuccess && 'Pronto. '}{situacao}
      </p>
      {erro && <p role="alert" className="mt-2 text-sm text-red-600">{erro}</p>}
      <button type="button" onClick={() => decidir(!valido)} aria-disabled={isPending}
        className={`mt-3 min-h-[44px] mouse:min-h-[36px] px-4 text-sm font-medium rounded-lg aria-disabled:opacity-60 aria-disabled:cursor-wait
          ${valido ? 'text-red-600 border border-red-200 hover:bg-red-50' : 'text-white bg-indigo-600 hover:bg-indigo-700'}`}>
        {isPending ? 'Salvando…' : valido ? 'Revogar o aceite' : 'Li e aceito o termo'}
      </button>
    </section>
  )
}
