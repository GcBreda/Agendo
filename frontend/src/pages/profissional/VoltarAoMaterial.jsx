// "← Material de apoio" no topo do Código de Ética, do DSM-5 e dos Documentos CFP (Dia 22).
// Os três saíram do menu e ficaram dentro do item Material de apoio: este link leva de volta a ele.
import React from 'react'
import { Link } from 'react-router-dom'
import { ROTA_MATERIAL } from './materialApoio'

export default function VoltarAoMaterial() {
  return (
    <Link to={ROTA_MATERIAL} className="inline-flex items-center gap-1 self-start min-h-[44px] mouse:min-h-0 text-xs text-indigo-600 hover:underline">
      <span aria-hidden="true">←</span> Material de apoio
    </Link>
  )
}
