// As linhas do resumo de uma consulta (Dia 31), iguais para o paciente e o profissional.
// Dia e horário são os de Brasília, e não os do relógio do computador.
import React from 'react'
import { paraBloco, paraHora, descreverDia } from '../utils/agendaGrade'
import { formatarReais, nomeDoTipo } from '../utils/formato'

export default function ResumoDaConsulta({ consulta, status, local }) {
  const { dia, inicio, fim } = paraBloco(consulta)
  const linhas = [
    ['Situação', <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-medium ${status.etiqueta}`}>{status.nome}</span>],
    ['Tipo', nomeDoTipo(consulta.tipoSessao)],
    ['Dia', descreverDia(dia)],
    ['Horário', `${paraHora(inicio)} às ${paraHora(fim)}`],
    ['Duração', `${fim - inicio} minutos`],
    ['Local', local || 'Não informado'],
    ['Valor', formatarReais(consulta.valor) || 'Não informado'],
  ]
  return (
    <dl className="-my-2 divide-y divide-gray-100">
      {linhas.map(([nome, valor]) => (
        <div key={nome} className="py-2 flex gap-4">
          <dt className="w-16 flex-shrink-0 text-sm text-gray-600">{nome}</dt>
          <dd className="flex-1 min-w-0 text-sm text-gray-900 break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
