// frontend/src/components/LocalDaConsulta.jsx
// Onde é a consulta (Dia 29), nas próximas consultas do paciente: o endereço do consultório com os
// botões "Abrir no Waze" e "Abrir no Google Maps", ou "On-line". Sem forma de atendimento informada
// pelo profissional, não mostra nada.
// O endereço completo só chega da API nas consultas em aberto (regra do servidor, LGPD art. 6º, III).
import React from 'react'
import { enderecoEmTexto, linkGoogleMaps, linkWaze, temEnderecoCompleto } from '../utils/endereco'

const COMO = {
  PRESENCIAL: 'Presencial',
  PRESENCIAL_E_ONLINE: 'Presencial ou on-line, a combinar com o profissional',
}

export default function LocalDaConsulta({ profissional, className = '' }) {
  const modalidade = profissional?.modalidade
  if (!modalidade) return null

  if (modalidade === 'ONLINE') {
    return (
      <p className={`text-xs text-gray-600 max-w-prose ${className}`}>
        <span className="font-medium">On-line.</span> O acesso à consulta é combinado com o profissional.
      </p>
    )
  }

  const temEndereco = temEnderecoCompleto(profissional)
  return (
    <div className={className}>
      <p className="text-xs text-gray-600 max-w-prose break-words">
        <span className="font-medium">{COMO[modalidade]}:</span>{' '}
        {temEndereco ? enderecoEmTexto(profissional) : 'endereço não informado.'}
      </p>
      {temEndereco && (
        <div className="flex flex-wrap gap-2 mt-1.5">
          <a href={linkWaze(profissional)} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center min-h-[44px] mouse:min-h-0 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50">
            Abrir no Waze<span className="sr-only"> (abre numa aba nova)</span>
          </a>
          <a href={linkGoogleMaps(profissional)} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center min-h-[44px] mouse:min-h-0 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50">
            Abrir no Google Maps<span className="sr-only"> (abre numa aba nova)</span>
          </a>
        </div>
      )}
    </div>
  )
}
