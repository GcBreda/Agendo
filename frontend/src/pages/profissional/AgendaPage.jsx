// Agenda do profissional, com três visões:
// - Dia e Semana: grade de horários no jeito do Google Agenda (components/agenda/GradeAgenda.jsx);
// - Lista: as consultas da semana uma embaixo da outra, inclusive as canceladas.
// As datas são as de Brasília (utils/agendaGrade.js), e não as do relógio do computador.

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useAgendamentos, useCancelarAgendamento, useRealizarAgendamento } from '../../hooks/useAgendamentos'
import { useMeusHorarios } from '../../hooks/useMeusHorarios'
import DashboardLayout from '../../components/layout/DashboardLayout'
import GradeAgenda, { ESTILO_DO_BLOCO } from '../../components/agenda/GradeAgenda'
import JanelaConsulta from '../../components/agenda/JanelaConsulta'
import { emBrasilia, semanaDe, somarDias, paraBloco, paraHora, descreverPeriodo, descreverDia, diaDaSemana } from '../../utils/agendaGrade'

const SIGLAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const STATUS_LABEL = {
  PENDENTE:   { label: 'Pendente',   cls: 'bg-amber-50 text-amber-700',   bar: 'bg-amber-400' },
  CONFIRMADO: { label: 'Confirmada', cls: 'bg-indigo-50 text-indigo-700', bar: 'bg-indigo-500' },
  REALIZADO:  { label: 'Realizada',  cls: 'bg-green-50 text-green-700',   bar: 'bg-green-500' },
  CANCELADO:  { label: 'Cancelada',  cls: 'bg-red-50 text-red-600',       bar: 'bg-red-400' },
}

const TIPO_LABEL = {
  AVALIACAO_INICIAL: 'Avaliação inicial',
  ACOMPANHAMENTO:    'Acompanhamento',
  TCC:               'TCC',
  PSICANALISE:       'Psicanálise',
}

const VISOES = [['dia', 'Dia'], ['semana', 'Semana'], ['lista', 'Lista']]

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

// No celular começa no dia; do tablet para cima, na semana, como no Google Agenda
function visaoInicial() {
  return window.matchMedia?.('(min-width: 768px)').matches ? 'semana' : 'dia'
}

export default function AgendaPage() {
  const { data: agendamentos = [], isLoading } = useAgendamentos()
  const { data: horarios } = useMeusHorarios()
  const { mutateAsync: cancelar, isPending: cancelando } = useCancelarAgendamento()
  const { mutateAsync: realizar, isPending: realizando } = useRealizarAgendamento()

  // Relógio de Brasília, atualizado a cada minuto para a linha vermelha do "agora" andar
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), 60_000)
    return () => clearInterval(relogio)
  }, [])
  const { dia: hoje, minutos: agoraMin } = emBrasilia(agora)

  const [dia, setDia]       = useState(hoje)        // dia escolhido, no formato AAAA-MM-DD
  const [visao, setVisao]   = useState(visaoInicial)
  const [aberta, setAberta] = useState(null)        // consulta aberta na janela de detalhes
  // useCallback: a mesma função a cada renderização (o relógio renderiza a página a cada minuto),
  // para a janela não refazer o efeito da tecla Esc sem necessidade
  const fecharJanela = useCallback(() => setAberta(null), [])

  const semana  = semanaDe(dia)
  const periodo = visao === 'dia' ? [dia] : semana
  const blocos  = useMemo(() => agendamentos.map(paraBloco).filter(Boolean), [agendamentos])
  const doDia   = d => blocos.filter(b => b.dia === d).sort((a, b) => a.inicio - b.inicio)
  const ativos  = blocos.filter(b => b.status !== 'CANCELADO') // canceladas aparecem só na Lista

  const noPeriodo     = blocos.filter(b => periodo.includes(b.dia))
  const qtdAtivas     = noPeriodo.filter(b => b.status !== 'CANCELADO').length
  const qtdCanceladas = noPeriodo.length - qtdAtivas

  const passo = visao === 'dia' ? 1 : 7
  const titulo = visao === 'dia' ? descreverDia(dia) : descreverPeriodo(semana[0], semana[6])

  // Nomes que a grade e a janela mostram (os mesmos da Lista)
  const rotulos = {
    tipo:   b => TIPO_LABEL[b.tipoSessao] || 'Consulta',
    status: b => STATUS_LABEL[b.status] || STATUS_LABEL.PENDENTE,
  }

  const podeCancelar = b => ['PENDENTE', 'CONFIRMADO'].includes(b.status)
  const podeRealizar = b => podeCancelar(b) && new Date(b.dataHora) <= agora

  async function handleCancelar(id) {
    if (!window.confirm('Deseja cancelar esta consulta?')) return
    try { await cancelar(id); setAberta(null) }
    catch { alert('Erro ao cancelar. Tente novamente.') }
  }

  async function handleRealizar(id) {
    if (!window.confirm('Marcar esta consulta como realizada?')) return
    try { await realizar(id); setAberta(null) }
    catch { alert('Erro ao marcar como realizada. Tente novamente.') }
  }

  const botaoNav = 'w-11 h-11 md:w-9 md:h-9 flex items-center justify-center border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500'

  return (
    <DashboardLayout titulo="Agenda">

      {/* Cabeçalho: período, navegação e escolha da visão */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-900">{titulo}</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {isLoading ? 'Carregando...' : `${plural(qtdAtivas, 'consulta', 'consultas')} ${visao === 'dia' ? 'neste dia' : 'nesta semana'}`}
            {!isLoading && qtdCanceladas > 0 && ` e ${plural(qtdCanceladas, 'cancelada', 'canceladas')}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDia(d => somarDias(d, -passo))} className={botaoNav}
            aria-label={visao === 'dia' ? 'Dia anterior' : 'Semana anterior'}>‹</button>
          <button type="button" onClick={() => setDia(hoje)}
            className={`min-h-[44px] md:min-h-[36px] px-3 text-sm rounded-lg border transition-colors
              ${periodo.includes(hoje) ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            Hoje
          </button>
          <button type="button" onClick={() => setDia(d => somarDias(d, passo))} className={botaoNav}
            aria-label={visao === 'dia' ? 'Próximo dia' : 'Próxima semana'}>›</button>

          <div role="group" aria-label="Visão da agenda" className="ml-auto lg:ml-3 flex rounded-lg border border-gray-200 overflow-hidden">
            {VISOES.map(([valor, nome]) => (
              <button key={valor} type="button" onClick={() => setVisao(valor)} aria-pressed={visao === valor}
                className={`min-h-[44px] md:min-h-[36px] px-3 text-sm transition-colors
                  ${visao === valor ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                {nome}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dia: faixa com os 7 dias da semana para trocar de dia com um toque */}
      {visao === 'dia' && (
        <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1">
          {semana.map(d => {
            const qtd = doDia(d).filter(b => b.status !== 'CANCELADO').length
            const escolhido = d === dia
            return (
              <button key={d} type="button" onClick={() => setDia(d)} aria-pressed={escolhido}
                aria-label={`${descreverDia(d)}: ${plural(qtd, 'consulta', 'consultas')}`}
                className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-lg border text-xs transition-colors
                  ${escolhido   ? 'bg-indigo-600 border-indigo-600 text-white'
                    : d === hoje ? 'bg-white border-indigo-400 text-indigo-700'
                    : d < hoje   ? 'bg-white border-gray-200 text-gray-500'
                    :              'bg-white border-gray-200 text-gray-800'}`}>
                <span className="font-medium">{SIGLAS[diaDaSemana(d)]}</span>
                <span className="text-sm font-semibold leading-none">{Number(d.slice(8))}</span>
                <span className={escolhido ? 'text-indigo-100' : qtd > 0 ? 'text-indigo-600 font-medium' : 'text-gray-300'}>
                  {isLoading ? '…' : qtd}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Dia e Semana: grade de horários */}
      {visao !== 'lista' && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
            {['PENDENTE', 'CONFIRMADO', 'REALIZADO'].map(s => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`w-3 h-3 rounded-sm border-l-4 ${ESTILO_DO_BLOCO[s]}`} />{STATUS_LABEL[s].label}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-gray-50 border border-gray-200" />Fora do expediente
            </span>
            {qtdCanceladas > 0 && <span>Canceladas aparecem na Lista.</span>}
          </div>

          {isLoading ? (
            <div className="bg-white border border-gray-200 rounded-xl px-5 py-10 text-center text-sm text-gray-500">Carregando...</div>
          ) : (
            <GradeAgenda
              dias={periodo}
              blocos={ativos}
              faixas={horarios?.faixas ?? []}
              hoje={hoje}
              agoraMin={agoraMin}
              rotulos={rotulos}
              onAbrir={setAberta}
              onEscolherDia={d => { setDia(d); setVisao('dia') }}
            />
          )}
        </>
      )}

      {/* Lista: a semana inteira, uma consulta embaixo da outra */}
      {visao === 'lista' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="px-5 py-8 text-center text-sm text-gray-500">Carregando...</div>
          ) : noPeriodo.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-gray-500">Nenhuma consulta nesta semana</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {semana.map(d => {
                const consultasDoDia = doDia(d)
                if (consultasDoDia.length === 0) return null
                return (
                  <div key={d}>
                    <div className="px-5 py-2 bg-gray-50 flex items-center gap-2">
                      <span className="text-xs font-medium text-gray-500">{descreverDia(d)}</span>
                      <span className="text-xs text-gray-500">({plural(consultasDoDia.length, 'consulta', 'consultas')})</span>
                    </div>

                    {consultasDoDia.map(b => {
                      const status = STATUS_LABEL[b.status] || STATUS_LABEL.PENDENTE
                      return (
                        <div key={b.id} className="px-5 py-3.5 flex flex-wrap md:flex-nowrap items-center gap-x-4 gap-y-2">
                          <span className="text-xs text-gray-500 w-10 text-right flex-shrink-0">{paraHora(b.inicio)}</span>
                          <div className={`w-1 h-10 rounded-full flex-shrink-0 ${status.bar}`}/>
                          <div className="flex-1 min-w-[10rem] md:min-w-0">
                            <p className={`text-sm font-medium text-gray-900 break-words ${b.status === 'CANCELADO' ? 'line-through opacity-60' : ''}`}>
                              {b.paciente?.usuario?.nome}
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5">{rotulos.tipo(b)} · {b.fim - b.inicio} min</p>
                          </div>
                          <div className="ml-auto flex items-center gap-2 flex-shrink-0">
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${status.cls}`}>{status.label}</span>
                            {podeRealizar(b) && (
                              <button type="button" onClick={() => handleRealizar(b.id)} disabled={realizando}
                                className="min-h-[44px] md:min-h-[32px] text-xs text-green-600 border border-green-200 px-2.5 rounded-lg hover:bg-green-50 disabled:opacity-50">
                                Realizada
                              </button>
                            )}
                            {podeCancelar(b) && (
                              <button type="button" onClick={() => handleCancelar(b.id)} disabled={cancelando}
                                className="min-h-[44px] md:min-h-[32px] text-xs text-red-500 border border-red-200 px-2.5 rounded-lg hover:bg-red-50 disabled:opacity-50">
                                Cancelar
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {aberta && (
        <JanelaConsulta
          consulta={aberta}
          rotulos={rotulos}
          podeRealizar={podeRealizar(aberta)}
          podeCancelar={podeCancelar(aberta)}
          ocupado={cancelando || realizando}
          onRealizar={() => handleRealizar(aberta.id)}
          onCancelar={() => handleCancelar(aberta.id)}
          onFechar={fecharJanela}
        />
      )}
    </DashboardLayout>
  )
}
