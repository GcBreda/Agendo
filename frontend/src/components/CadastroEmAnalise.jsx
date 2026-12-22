import React from 'react'
import { useMeuPerfilProfissional } from '../hooks/useMeuPerfil'

const AVISOS = {
  EM_ANALISE: {
    titulo: 'Seu cadastro está em análise',
    texto: 'O administrador vai conferir o seu CRP. Até lá, você não aparece para os pacientes, mas já pode preencher o perfil e os seus horários.',
  },
  RECUSADO: {
    titulo: 'Seu cadastro não está aprovado',
    texto: 'Você não aparece para os pacientes e não tem acesso aos prontuários. Fale com a pessoa responsável pelo Agendô no local.',
  },
}

// O profissional novo precisa saber por que ninguém marca consulta com ele (22/12)
export default function CadastroEmAnalise() {
  const { data } = useMeuPerfilProfissional(true)
  const aviso = AVISOS[data?.situacao]
  if (!aviso) return null
  return (
    <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
      <p className="text-sm font-medium text-amber-800">{aviso.titulo}</p>
      <p className="text-sm text-amber-800 mt-0.5 max-w-prose">{aviso.texto}</p>
    </div>
  )
}
