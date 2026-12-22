import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useConsentimento } from '../hooks/useConsentimento'

const CHAVE = 'agendo_termo_agora_nao'
const adiou = () => { try { return localStorage.getItem(CHAVE) === '1' } catch { return false } }

// Convite para ler o termo do prontuário. "Agora não" some com o aviso neste navegador: o aceite é uma
// escolha livre (LGPD, art. 5º, XII), e insistir a cada entrada não deixaria ser. O termo continua em
// Configurações > Prontuário. Quem já aceitou ou revogou não vê o aviso.
export default function AvisoDoTermo() {
  const { data } = useConsentimento()
  const [escondido, setEscondido] = useState(adiou)
  if (escondido || !data || data.ultimo) return null

  function agoraNao() {
    setEscondido(true)
    try { localStorage.setItem(CHAVE, '1') } catch { /* sem armazenamento: aparece de novo na próxima vez */ }
  }

  return (
    <section aria-labelledby="titulo-termo" className="bg-white border border-gray-200 rounded-xl px-5 py-4">
      <h2 id="titulo-termo" className="text-sm font-medium text-gray-900">Você autoriza o prontuário no Agendô?</h2>
      <p className="text-sm text-gray-700 mt-1 max-w-prose">Leia o termo e decida se o profissional que atende você pode guardar as anotações das sessões aqui. Você pode mudar de ideia depois.</p>
      <div className="flex flex-wrap gap-2 mt-3">
        <Link to="/configuracoes" state={{ aba: 'prontuario' }}
          className="inline-flex items-center min-h-[44px] mouse:min-h-[36px] px-4 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">Ler o termo</Link>
        <button type="button" onClick={agoraNao}
          className="min-h-[44px] mouse:min-h-[36px] px-4 text-sm text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50">Agora não</button>
      </div>
    </section>
  )
}
