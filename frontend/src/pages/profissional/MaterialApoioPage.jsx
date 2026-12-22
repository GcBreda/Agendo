// Material de apoio (Dia 22, pedido 24): junta num item só do menu o Código de Ética, o DSM-5 e os
// Documentos CFP, que eram 3 itens. O menu do profissional caiu de 9 para 7 itens, e nada se perdeu:
// as três páginas e os endereços delas continuam iguais.
import React from 'react'
import { Link } from 'react-router-dom'
import DashboardLayout from '../../components/layout/DashboardLayout'
import { MATERIAIS } from './materialApoio'

export default function MaterialApoioPage() {
  return (
    <DashboardLayout titulo="Material de apoio">
      <p className="max-w-prose text-sm text-gray-600 leading-relaxed">
        Consultas rápidas para o dia a dia, com busca. Os textos oficiais ficam nos sites do Conselho Federal de
        Psicologia (CFP) e da American Psychiatric Association (APA).
      </p>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MATERIAIS.map(material => (
          <li key={material.rota}>
            <Link to={material.rota}
              className="flex flex-col h-full min-h-[44px] bg-white border border-gray-200 rounded-xl p-5 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
              <span className="text-base font-medium text-gray-900">{material.titulo}</span>
              <span className="mt-1 text-sm text-gray-600">{material.descricao}</span>
              <span className="mt-3 text-xs text-gray-500">{material.fonte}</span>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardLayout>
  )
}
