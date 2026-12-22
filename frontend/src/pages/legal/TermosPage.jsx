// Termos de Uso (Dia 21). Rascunho: o texto está em conteudoLegal.js.
import React from 'react'
import PaginaLegal from './PaginaLegal'
import { TERMOS, PRIVACIDADE } from './conteudoLegal'

export default function TermosPage() {
  return <PaginaLegal pagina={TERMOS} outra={PRIVACIDADE} />
}
