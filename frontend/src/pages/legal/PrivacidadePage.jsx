// Política de Privacidade (Dia 21). Rascunho: o texto está em conteudoLegal.js.
import React from 'react'
import PaginaLegal from './PaginaLegal'
import { PRIVACIDADE, TERMOS } from './conteudoLegal'

export default function PrivacidadePage() {
  return <PaginaLegal pagina={PRIVACIDADE} outra={TERMOS} />
}
