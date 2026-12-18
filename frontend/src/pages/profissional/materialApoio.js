// Os três conteúdos do Material de apoio (Dia 22) e os sites oficiais de cada um.
// O menu, a página Material de apoio e o "← Material de apoio" de cada conteúdo usam esta lista.
// Links externos: só para as páginas oficiais, conferidas em 17/12/2026. Um PDF guardado em site de
// terceiros pode ser cópia sem autorização (era o caso do DSM-5) e pode sumir sem aviso.

export const ROTA_MATERIAL = '/profissional/material-de-apoio'

export const SITES_OFICIAIS = {
  // Página do CFP "Código de Ética Profissional do Psicólogo – Atualizado", que leva ao PDF em vigor.
  // O endereço antigo apontava direto para um PDF (codigo-de-etica-psicologia.pdf), e o link quebrou.
  codigoEtica: 'https://site.cfp.org.br/legislacao/codigo-de-etica-psicologia/',
  // Página oficial do DSM-5-TR na American Psychiatric Association (em inglês). O manual é vendido pela APA.
  dsm: 'https://psychiatry.org/psychiatrists/practice/dsm',
}

export const MATERIAIS = [
  {
    rota: '/profissional/codigo-etica',
    titulo: 'Código de Ética',
    descricao: 'Os princípios e os artigos do Código de Ética Profissional do Psicólogo, com busca.',
    fonte: 'Resolução CFP 010/2005',
  },
  {
    rota: '/profissional/dsm5',
    titulo: 'DSM-5',
    descricao: 'As principais mudanças do DSM-5, o que o DSM-5-TR acrescentou e como usar o manual.',
    fonte: 'American Psychiatric Association (APA)',
  },
  {
    rota: '/profissional/documentos-cfp',
    titulo: 'Documentos CFP',
    descricao: 'Como elaborar cada documento psicológico, com um modelo pronto para copiar e preencher.',
    fonte: 'Resolução CFP 006/2019',
  },
]
