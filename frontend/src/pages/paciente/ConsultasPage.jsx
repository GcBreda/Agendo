import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAgendamentos, useCancelarAgendamento } from '../../hooks/useAgendamentos'
import DashboardLayout from '../../components/layout/DashboardLayout'
import FalhaAoCarregar, { semDados } from '../../components/FalhaAoCarregar'
import Janela from '../../components/Janela'
import LocalDaConsulta from '../../components/LocalDaConsulta'
import ResumoDaConsulta from '../../components/ResumoDaConsulta'
import { mensagemDoErro } from '../../utils/sessao'
import { nomeDaModalidade } from '../../utils/endereco'
import { dataPorExtenso } from '../../utils/formato'
import { situacao, podeCancelar, podeRegistrarPresenca } from '../../utils/situacao'

// Consulta pendente/confirmada cujo horário já passou: espera o profissional registrar a presença
const AGUARDANDO_REGISTRO = { nome: 'Aguardando registro', etiqueta: 'bg-amber-50 text-amber-700' }

const TIPO_LABEL = {
  AVALIACAO_INICIAL: 'Avaliação inicial',
  ACOMPANHAMENTO:    'Acompanhamento',
  TCC:               'Terapia cognitivo-comportamental',
  PSICANALISE:       'Psicanálise',
}

// O nome abre o resumo da consulta. É um botão: o teclado e o leitor de tela também chegam nele.
function NomeQueAbre({ consulta, cor, onAbrir }) {
  return (
    <button type="button" onClick={() => onAbrir(consulta)}
      className={`inline-flex items-center min-h-[44px] mouse:min-h-0 text-left text-sm font-medium break-words hover:underline ${cor}`}>
      {consulta.profissional?.usuario?.nome}<span className="sr-only">, ver detalhes</span>
    </button>
  )
}

export default function ConsultasPage() {
  const [aberta, setAberta] = useState(null) // consulta aberta na janela de detalhes
  const consultas = useAgendamentos()
  const { data: agendamentos = [], isLoading } = consultas
  const { mutateAsync: cancelar, isPending: cancelando } = useCancelarAgendamento()

  const agora     = new Date()
  // Próximas: em aberto e antes do horário (são as que ainda dá para cancelar).
  // Histórico: todas as outras (realizada, falta, cancelada ou esperando o registro de presença).
  const proximas  = agendamentos.filter(a => podeCancelar(a, agora))
    .sort((a, b) => new Date(a.dataHora) - new Date(b.dataHora))
  const passadas  = agendamentos.filter(a => !podeCancelar(a, agora))
    .sort((a, b) => new Date(b.dataHora) - new Date(a.dataHora))

  const statusDe = a => podeRegistrarPresenca(a, agora) ? AGUARDANDO_REGISTRO : situacao(a.status)

  async function handleCancelar(id) {
    if (!window.confirm('Deseja cancelar esta consulta?')) return
    try {
      await cancelar(id)
    } catch (err) {
      // a mensagem do servidor é genérica, como "Esta consulta não pode mais ser cancelada."
      alert(mensagemDoErro(err, 'Erro ao cancelar. Tente novamente.'))
    }
  }

  function formatarHora(iso) {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  }

  if (isLoading) {
    return (
      <DashboardLayout titulo="Minhas consultas">
        <div className="flex items-center justify-center py-20">
          <p className="text-sm text-gray-500">Carregando consultas...</p>
        </div>
      </DashboardLayout>
    )
  }

  // Sem dados do servidor, nada de "0 consultas": só o aviso
  if (semDados(consultas)) {
    return <DashboardLayout titulo="Minhas consultas"><FalhaAoCarregar consulta={consultas} oQue="as consultas"/></DashboardLayout>
  }

  return (
    <DashboardLayout titulo="Minhas consultas">
      <FalhaAoCarregar consulta={consultas} oQue="as consultas"/>

      {/* Botão agendar */}
      <div className="flex justify-end">
        <Link to="/paciente/agendar"
          className="inline-flex items-center min-h-[44px] mouse:min-h-0 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          + Nova consulta
        </Link>
      </div>

      {/* Próximas consultas */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-medium text-gray-900">Próximas consultas</h2>
          <p className="text-xs text-gray-500 mt-0.5">{proximas.length} agendamento{proximas.length !== 1 ? 's' : ''}</p>
        </div>

        {proximas.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-gray-300" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M8 2v4M16 2v4M3 10h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <p className="text-sm text-gray-500 mb-3">Nenhuma consulta agendada</p>
            <Link to="/paciente/agendar"
              className="inline-flex items-center min-h-[44px] mouse:inline mouse:min-h-0 text-sm font-medium text-indigo-600 hover:underline">
              Agendar agora →
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {proximas.map(ag => {
              const status = situacao(ag.status)
              return (
                <div key={ag.id} className="px-5 py-4 flex flex-wrap md:flex-nowrap items-center gap-x-4 gap-y-2">
                  {/* Data */}
                  <div className="w-12 flex-shrink-0 text-center">
                    <div className="text-lg font-semibold text-gray-900 leading-none">
                      {new Date(ag.dataHora).getDate()}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {new Date(ag.dataHora).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
                    </div>
                  </div>

                  {/* Barra colorida */}
                  <div className={`w-1 h-12 rounded-full flex-shrink-0 ${status.barra}`}/>

                  {/* Info */}
                  <div className="flex-1 min-w-[10rem] md:min-w-0">
                    <NomeQueAbre consulta={ag} cor="text-gray-900" onAbrir={setAberta}/>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {TIPO_LABEL[ag.tipoSessao]} · {formatarHora(ag.dataHora)} · {ag.duracaoMin} min
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {dataPorExtenso(ag.dataHora)}
                    </p>
                    {/* Onde é a consulta: endereço com Waze e Google Maps, ou on-line (Dia 29) */}
                    <LocalDaConsulta profissional={ag.profissional} className="mt-2"/>
                  </div>

                  {/* Status + ações */}
                  <div className="ml-auto flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${status.etiqueta}`}>
                      {status.nome}
                    </span>
                    {podeCancelar(ag, agora) && (
                      <button
                        onClick={() => handleCancelar(ag.id)}
                        disabled={cancelando}
                        className="inline-flex items-center min-h-[44px] mouse:min-h-0 text-xs text-red-600 hover:text-red-700 border border-red-200 hover:border-red-400 px-2.5 py-1 rounded-lg transition-colors disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Histórico */}
      {passadas.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-gray-900">Histórico</h2>
              <p className="text-xs text-gray-500 mt-0.5">{passadas.length} {passadas.length === 1 ? 'sessão' : 'sessões'}</p>
            </div>
            <Link to="/paciente/historico" className="inline-flex items-center min-h-[44px] mouse:min-h-0 text-xs text-indigo-600 hover:underline">
              Ver tudo →
            </Link>
          </div>
          <div className="divide-y divide-gray-100">
            {passadas.slice(0, 3).map(ag => {
              const status = statusDe(ag)
              return (
                <div key={ag.id} className="px-5 py-4 flex flex-wrap md:flex-nowrap items-center gap-x-4 gap-y-2">
                  <div className="w-12 flex-shrink-0 text-center">
                    <div className="text-lg font-semibold text-gray-500 leading-none">
                      {new Date(ag.dataHora).getDate()}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {new Date(ag.dataHora).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
                    </div>
                  </div>
                  <div className="w-1 h-12 rounded-full flex-shrink-0 bg-gray-200"/>
                  <div className="flex-1 min-w-[10rem] md:min-w-0">
                    <NomeQueAbre consulta={ag} cor="text-gray-600" onAbrir={setAberta}/>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {TIPO_LABEL[ag.tipoSessao]} · {formatarHora(ag.dataHora)}
                    </p>
                  </div>
                  <span className={`ml-auto text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${status.etiqueta}`}>
                    {status.nome}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* O endereço só vem do servidor nas consultas em aberto; nas outras, só a forma de atendimento */}
      {aberta && (
        <Janela titulo={aberta.profissional?.usuario?.nome} onFechar={() => setAberta(null)}>
          <ResumoDaConsulta consulta={aberta} status={statusDe(aberta)}
            local={aberta.profissional?.modalidade && (podeCancelar(aberta, agora)
              ? <LocalDaConsulta profissional={aberta.profissional}/>
              : nomeDaModalidade(aberta.profissional.modalidade))}/>
        </Janela>
      )}
    </DashboardLayout>
  )
}
