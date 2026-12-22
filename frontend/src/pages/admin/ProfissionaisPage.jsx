import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import DashboardLayout from '../../components/layout/DashboardLayout'
import FalhaAoCarregar, { semDados } from '../../components/FalhaAoCarregar'
import { adminService } from '../../services/api'
import { mensagemDoErro } from '../../utils/sessao'

const SITUACOES = {
  EM_ANALISE: { nome: 'Em análise', etiqueta: 'bg-amber-50 text-amber-700' },
  APROVADO:   { nome: 'Aprovado',   etiqueta: 'bg-green-50 text-green-700' },
  RECUSADO:   { nome: 'Recusado',   etiqueta: 'bg-red-50 text-red-600' },
}
const ORDEM = ['EM_ANALISE', 'APROVADO', 'RECUSADO']
const emData = iso => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

// Cadastro dos profissionais (22/12): o administrador confere o CRP no site do conselho e decide.
// O Agendô não consulta o conselho sozinho, por isso a tela lembra a conferência antes de aprovar.
export default function ProfissionaisPage() {
  const queryClient = useQueryClient()
  const [erro, setErro] = useState('')
  const consulta = useQuery({
    queryKey: ['admin-profissionais'],
    queryFn: async () => (await adminService.profissionais()).data.profissionais,
  })
  const { mutate, isPending } = useMutation({
    mutationFn: ({ id, situacao }) => adminService.avaliar(id, situacao),
    onError: err => setErro(mensagemDoErro(err, 'Não foi possível salvar. Tente de novo.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin-profissionais'] }),
  })

  function decidir(p, situacao) {
    if (isPending) return
    const pergunta = situacao === 'APROVADO'
      ? `Você conferiu o CRP ${p.crp} no site do conselho? ${p.usuario.nome} vai aparecer para os pacientes.`
      : `${p.situacao === 'APROVADO' ? 'Suspender' : 'Recusar'} ${p.usuario.nome}? A pessoa deixa de aparecer para os pacientes e perde o acesso aos prontuários. As consultas já marcadas continuam.`
    if (!window.confirm(pergunta)) return
    setErro('')
    mutate({ id: p.id, situacao })
  }

  const lista = [...(consulta.data || [])].sort((a, b) => ORDEM.indexOf(a.situacao) - ORDEM.indexOf(b.situacao))
  const emAnalise = lista.filter(p => p.situacao === 'EM_ANALISE').length

  return (
    <DashboardLayout titulo="Profissionais">
      <FalhaAoCarregar consulta={consulta} oQue="os cadastros"/>
      {!semDados(consulta) && <>
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            {consulta.isLoading ? 'Carregando…' : emAnalise === 0 ? 'Nenhum cadastro em análise' : `${emAnalise} ${emAnalise === 1 ? 'cadastro' : 'cadastros'} em análise`}
          </h2>
          <p className="text-sm text-gray-600 mt-1 max-w-prose">Antes de aprovar, confira no site do Conselho Regional de Psicologia se o registro existe, está ativo e é desta pessoa.</p>
        </div>
        {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
        <ul className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
          {lista.map(p => {
            const s = SITUACOES[p.situacao]
            return (
              <li key={p.id} className="px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="min-w-0 flex-[1_1_14rem]">
                  <p className="text-sm font-medium text-gray-900 break-words">{p.usuario.nome}</p>
                  <p className="text-sm text-gray-700">CRP {p.crp} · {p.especialidade.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-gray-600 break-words">{p.usuario.email} · cadastro em {emData(p.criadoEm)}</p>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${s.etiqueta}`}>{s.nome}</span>
                <div className="flex gap-2">
                  {p.situacao !== 'APROVADO' && (
                    <button type="button" onClick={() => decidir(p, 'APROVADO')} aria-disabled={isPending} aria-label={`Aprovar ${p.usuario.nome}`}
                      className="min-h-[44px] mouse:min-h-[36px] px-3 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 aria-disabled:opacity-60">Aprovar</button>
                  )}
                  {p.situacao !== 'RECUSADO' && (
                    <button type="button" onClick={() => decidir(p, 'RECUSADO')} aria-disabled={isPending}
                      aria-label={`${p.situacao === 'APROVADO' ? 'Suspender' : 'Recusar'} ${p.usuario.nome}`}
                      className="min-h-[44px] mouse:min-h-[36px] px-3 text-sm font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 aria-disabled:opacity-60">
                      {p.situacao === 'APROVADO' ? 'Suspender' : 'Recusar'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
          {!consulta.isLoading && lista.length === 0 && <li className="px-5 py-8 text-sm text-gray-600 text-center">Nenhum profissional cadastrado</li>}
        </ul>
      </>}
    </DashboardLayout>
  )
}
