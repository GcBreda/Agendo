import React from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useAgendamentos } from '../../hooks/useAgendamentos'
import DashboardLayout from '../../components/layout/DashboardLayout'
import FalhaAoCarregar, { semDados } from '../../components/FalhaAoCarregar'
import CadastroEmAnalise from '../../components/CadastroEmAnalise'
import { saudacao, diasAte, diaEHora, horaEmBrasilia, diaEMes, nomeDoTipo } from '../../utils/formato'
import { situacao, proximasConsultas, podeRegistrarPresenca } from '../../utils/situacao'

export default function ProfissionalDashboard() {
  const { usuario } = useAuth()
  const consultas = useAgendamentos()
  const { data: agendamentos = [], isLoading } = consultas

  const agora = new Date()

  // "Hoje" pelo calendário de Brasília, o mesmo da Agenda (0 dias de distância = hoje)
  const deHoje = agendamentos
    .filter(ag => diasAte(ag.dataHora, agora) === 0)
    .sort((a, b) => new Date(a.dataHora) - new Date(b.dataHora))

  const confirmadas = deHoje.filter(a => a.status === 'CONFIRMADO').length
  // Já começaram e ainda não têm presença registrada (Compareceu ou Faltou, na Agenda)
  const semRegistro = deHoje.filter(a => podeRegistrarPresenca(a, agora)).length
  const realizadas  = agendamentos.filter(a => a.status === 'REALIZADO').length
  const proximas    = proximasConsultas(agendamentos, agora) // da mais perto para a mais longe
  // Destaque da próxima (Dia 23, pedido 15): a primeira que ainda não começou. A que já começou e espera
  // o registro de presença continua no aviso do topo e na Agenda de hoje.
  const proxima     = proximas[0]

  // Pacientes únicos
  const pacientesUnicos = [...new Set(agendamentos.map(a => a.pacienteId))].length

  // Sem dados do servidor, nada de "0 consultas": só o aviso
  if (semDados(consultas)) {
    return <DashboardLayout titulo="Visão geral"><FalhaAoCarregar consulta={consultas} oQue="as consultas"/></DashboardLayout>
  }

  return (
    <DashboardLayout titulo="Visão geral">
      <FalhaAoCarregar consulta={consultas} oQue="as consultas"/>

      <CadastroEmAnalise/>

      {/* Boas vindas */}
      <div className="bg-indigo-600 rounded-xl px-5 py-4 flex flex-col items-start gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-medium text-white">
            {saudacao(usuario?.nome, agora)}
          </p>
          <p className="text-xs text-indigo-200 mt-0.5">
            Você tem <strong className="text-white">{deHoje.length} consulta{deHoje.length !== 1 ? 's' : ''}</strong> hoje · {confirmadas} confirmada{confirmadas !== 1 ? 's' : ''}
            {semRegistro > 0 && (
              <> · <strong className="text-white">{semRegistro} {semRegistro === 1 ? 'aguarda' : 'aguardam'} o registro de presença</strong></>
            )}
          </p>
        </div>
        <Link to="/profissional/agenda"
          className="inline-flex items-center min-h-[44px] mouse:min-h-0 text-xs font-medium text-indigo-700 bg-white px-3 py-1.5 rounded-lg hover:bg-indigo-50">
          Ver agenda →
        </Link>
      </div>

      {/* Próxima consulta em destaque (Dia 23) */}
      {proxima && (
        <section aria-labelledby="titulo-proxima"
          className="bg-white border border-gray-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 id="titulo-proxima" className="text-xs font-medium text-gray-500">Próxima consulta</h2>
            <p className="mt-1 text-lg font-semibold text-gray-900">{diaEHora(proxima.dataHora, agora)}</p>
            <p className="mt-0.5 text-sm text-gray-700 break-words">
              {proxima.paciente?.usuario?.nome} · {nomeDoTipo(proxima.tipoSessao)} · {proxima.duracaoMin} min
            </p>
          </div>
          <Link to="/profissional/agenda" className="inline-flex items-center min-h-[44px] mouse:min-h-0 text-xs font-medium text-indigo-600 hover:underline">
            Ver na Agenda
          </Link>
        </section>
      )}

      {/* Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Consultas hoje</p>
          <p className="text-2xl font-semibold text-gray-900">{isLoading ? '...' : deHoje.length}</p>
          <p className="text-xs text-indigo-600 mt-1">{confirmadas} {confirmadas === 1 ? 'confirmada' : 'confirmadas'}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Próximas</p>
          <p className="text-2xl font-semibold text-gray-900">{isLoading ? '...' : proximas.length}</p>
          <p className="text-xs text-gray-400 mt-1">agendadas</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Pacientes ativos</p>
          <p className="text-2xl font-semibold text-gray-900">{isLoading ? '...' : pacientesUnicos}</p>
          <p className="text-xs text-gray-400 mt-1">no total</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Sessões realizadas</p>
          <p className="text-2xl font-semibold text-gray-900">{isLoading ? '...' : realizadas}</p>
          <p className="text-xs text-green-600 mt-1">↑ este período</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Agenda de hoje */}
        <div className="md:col-span-2 bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-medium text-gray-900">Agenda de hoje</h2>
            <Link to="/profissional/agenda" className="inline-flex items-center min-h-[44px] mouse:min-h-0 text-xs text-indigo-600 hover:underline">Ver completa →</Link>
          </div>

          {isLoading ? (
            <div className="px-5 py-8 text-center text-sm text-gray-400">Carregando...</div>
          ) : deHoje.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-gray-400">Nenhuma consulta hoje</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {deHoje.map(ag => {
                const status = situacao(ag.status)
                return (
                  <div key={ag.id} className="px-5 py-3.5 flex flex-wrap md:flex-nowrap items-center gap-x-3 gap-y-2">
                    <span className="text-xs text-gray-400 w-10 text-right flex-shrink-0">
                      {horaEmBrasilia(ag.dataHora)}
                    </span>
                    <div className={`w-1 h-10 rounded-full flex-shrink-0 ${status.barra}`}/>
                    <div className="flex-1 min-w-[10rem] md:min-w-0">
                      <p className="text-sm font-medium text-gray-900 break-words">
                        {ag.paciente?.usuario?.nome}
                      </p>
                      <p className="text-xs text-gray-400">{nomeDoTipo(ag.tipoSessao)} · {ag.duracaoMin} min</p>
                    </div>
                    {/* Já começou e não tem presença: leva para a Lista da Agenda, onde ficam Compareceu e Faltou */}
                    {podeRegistrarPresenca(ag, agora) ? (
                      <Link to="/profissional/agenda" state={{ visao: 'lista' }}
                        aria-label={`Registrar presença de ${ag.paciente?.usuario?.nome || 'paciente'}, consulta das ${horaEmBrasilia(ag.dataHora)}`}
                        className="ml-auto inline-flex items-center min-h-[44px] mouse:min-h-[28px] px-3 text-xs font-medium flex-shrink-0 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:underline">
                        Registrar presença
                      </Link>
                    ) : (
                      <span className={`ml-auto text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${status.etiqueta}`}>
                        {status.nome}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Próximas + atalhos */}
        <div className="flex flex-col gap-4">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <h2 className="text-sm font-medium text-gray-900">Próximas consultas</h2>
            </div>
            {proximas.length === 0 ? (
              <p className="text-xs text-gray-400 px-4 py-4">Nenhuma consulta agendada</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {proximas.slice(0, 4).map(ag => (
                  <div key={ag.id} className="px-4 py-3 flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-xs font-medium flex items-center justify-center flex-shrink-0">
                      {ag.paciente?.usuario?.nome?.split(' ').slice(0,2).map(n=>n[0]).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-900 break-words">{ag.paciente?.usuario?.nome}</p>
                      <p className="text-xs text-gray-400">
                        {diaEMes(ag.dataHora)} · {horaEmBrasilia(ag.dataHora)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Atalhos */}
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <h2 className="text-sm font-medium text-gray-900 mb-3">Acesso rápido</h2>
            <div className="flex flex-col gap-2">
              <Link to="/profissional/pacientes"
                className="flex items-center gap-2 min-h-[44px] mouse:min-h-0 text-xs text-gray-600 hover:text-indigo-600 py-1.5">
                <span className="w-6 h-6 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">👥</span>
                Ver pacientes
              </Link>
              <Link to="/profissional/prontuarios"
                className="flex items-center gap-2 min-h-[44px] mouse:min-h-0 text-xs text-gray-600 hover:text-indigo-600 py-1.5">
                <span className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center">📋</span>
                Prontuários
              </Link>
              <Link to="/profissional/financeiro"
                className="flex items-center gap-2 min-h-[44px] mouse:min-h-0 text-xs text-gray-600 hover:text-indigo-600 py-1.5">
                <span className="w-6 h-6 rounded-lg bg-amber-50 flex items-center justify-center">💰</span>
                Financeiro
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}