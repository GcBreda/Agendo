// Agenda do profissional, com três visões:
// - Dia e Semana: grade de horários no jeito do Google Agenda (components/agenda/GradeAgenda.jsx);
// - Lista: as consultas da semana uma embaixo da outra, inclusive as canceladas.
// As datas são as de Brasília (utils/agendaGrade.js), e não as do relógio do computador.
// Antes do horário de uma consulta dá para cancelar; depois, o profissional registra se o paciente
// compareceu ou faltou (regras em utils/situacao.js, as mesmas do servidor).

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAgendamentos, useCancelarAgendamento, useConfirmarAgendamento, useRealizarAgendamento, useRegistrarFalta } from '../../hooks/useAgendamentos'
import { useMeusHorarios } from '../../hooks/useMeusHorarios'
import DashboardLayout from '../../components/layout/DashboardLayout'
import FalhaAoCarregar, { semDados } from '../../components/FalhaAoCarregar'
import GradeAgenda, { ESTILO_DO_BLOCO } from '../../components/agenda/GradeAgenda'
import JanelaConsulta from '../../components/agenda/JanelaConsulta'
import { emBrasilia, semanaDe, somarDias, paraBloco, paraHora, descreverPeriodo, descreverDia, diaDaSemana } from '../../utils/agendaGrade'
import { mensagemDoErro } from '../../utils/sessao'
import { situacao, podeCancelar, podeConfirmar, podeRegistrarPresenca } from '../../utils/situacao'

const SIGLAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const TIPO_LABEL = {
  AVALIACAO_INICIAL: 'Avaliação inicial',
  ACOMPANHAMENTO:    'Acompanhamento',
  TCC:               'TCC',
  PSICANALISE:       'Psicanálise',
}

const VISOES = [['dia', 'Dia'], ['semana', 'Semana'], ['lista', 'Lista']]

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

// No celular começa no dia; do tablet para cima, na semana, como no Google Agenda.
// Quem chega pelo "Registrar presença" da Visão geral abre na Lista, onde ficam os botões.
function visaoInicial(pedida) {
  if (VISOES.some(([v]) => v === pedida)) return pedida
  return window.matchMedia?.('(min-width: 768px)').matches ? 'semana' : 'dia'
}

export default function AgendaPage() {
  const consultas = useAgendamentos()
  const { data: agendamentos = [], isLoading } = consultas
  const { data: horarios } = useMeusHorarios()
  const { mutateAsync: cancelar, isPending: cancelando } = useCancelarAgendamento()
  const { mutateAsync: confirmar, isPending: confirmando } = useConfirmarAgendamento()
  const { mutateAsync: realizar, isPending: realizando } = useRealizarAgendamento()
  const { mutateAsync: faltar,   isPending: faltando }   = useRegistrarFalta()

  // Relógio de Brasília, atualizado a cada minuto para a linha vermelha do "agora" andar
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), 60_000)
    return () => clearInterval(relogio)
  }, [])
  const { dia: hoje, minutos: agoraMin } = emBrasilia(agora)

  const [dia, setDia]       = useState(hoje)        // dia escolhido, no formato AAAA-MM-DD
  const pedida = useLocation().state?.visao
  const [visao, setVisao]   = useState(() => visaoInicial(pedida))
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
  const qtdSemRegistro = noPeriodo.filter(b => podeRegistrarPresenca(b, agora)).length // já passaram, sem presença

  const passo = visao === 'dia' ? 1 : 7
  const titulo = visao === 'dia' ? descreverDia(dia) : descreverPeriodo(semana[0], semana[6])

  // Nomes que a grade e a janela mostram (os mesmos da Lista)
  const rotulos = {
    tipo:    b => TIPO_LABEL[b.tipoSessao] || 'Consulta',
    status:  b => situacao(b.status),
    aguarda: b => podeRegistrarPresenca(b, agora), // já começou e ainda não tem presença registrada
  }

  const ocupado = cancelando || confirmando || realizando || faltando

  // Pede confirmação, grava e fecha a janela. Se o servidor recusar, mostra o motivo que ele deu
  // (as mensagens dele são genéricas, como "Esta consulta já foi registrada ou cancelada.").
  // Enquanto o pedido vai ao servidor, Compareceu, Faltou e Cancelar ficam com aria-disabled, e não
  // disabled (Dia 20): um botão disabled perde o foco do teclado, e quem usa teclado ou leitor de tela
  // fica sem saber onde está (como no Agendar desde o Dia 8). Por isso o clique é ignorado aqui, e o
  // ref barra um segundo clique antes de a tela atualizar.
  const enviando = useRef(false)
  async function mudar(acao, pergunta, erroPadrao) {
    if (enviando.current || ocupado) return
    if (!window.confirm(pergunta)) return
    enviando.current = true
    try { await acao(); setAberta(null) }
    catch (err) { alert(mensagemDoErro(err, erroPadrao)) }
    finally { enviando.current = false }
  }

  const nomeDe = b => b.paciente?.usuario?.nome || 'o paciente'
  const FINAL = 'Depois de registrado, não dá para mudar.'

  const handleConfirmar = b => mudar(() => confirmar(b.id), `Confirmar a consulta de ${nomeDe(b)}?`, 'Erro ao confirmar. Tente novamente.')
  const handleCancelar  = b => mudar(() => cancelar(b.id), 'Deseja cancelar esta consulta?', 'Erro ao cancelar. Tente novamente.')
  const handleCompareceu = b => mudar(() => realizar(b.id), `Registrar que ${nomeDe(b)} compareceu à consulta? ${FINAL}`, 'Erro ao registrar. Tente novamente.')
  const handleFaltou    = b => mudar(() => faltar(b.id), `Registrar que ${nomeDe(b)} faltou à consulta? ${FINAL}`, 'Erro ao registrar. Tente novamente.')

  const botaoNav = 'w-11 h-11 mouse:w-9 mouse:h-9 flex items-center justify-center border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500'

  // Sem dados do servidor, nada de "0 consultas": só o aviso
  if (semDados(consultas)) {
    return <DashboardLayout titulo="Agenda"><FalhaAoCarregar consulta={consultas} oQue="as consultas"/></DashboardLayout>
  }

  return (
    <DashboardLayout titulo="Agenda">
      <FalhaAoCarregar consulta={consultas} oQue="as consultas"/>

      {/* Cabeçalho: período, navegação e escolha da visão */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-900">{titulo}</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {isLoading ? 'Carregando...' : `${plural(qtdAtivas, 'consulta', 'consultas')} ${visao === 'dia' ? 'neste dia' : 'nesta semana'}`}
            {!isLoading && qtdCanceladas > 0 && ` e ${plural(qtdCanceladas, 'cancelada', 'canceladas')}`}
            {!isLoading && qtdSemRegistro > 0 && (
              <span className="text-amber-700"> · {plural(qtdSemRegistro, 'aguarda', 'aguardam')} o registro de presença</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDia(d => somarDias(d, -passo))} className={botaoNav}
            aria-label={visao === 'dia' ? 'Dia anterior' : 'Semana anterior'}>‹</button>
          <button type="button" onClick={() => setDia(hoje)}
            className={`min-h-[44px] mouse:min-h-[36px] px-3 text-sm rounded-lg border transition-colors
              ${periodo.includes(hoje) ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            Hoje
          </button>
          <button type="button" onClick={() => setDia(d => somarDias(d, passo))} className={botaoNav}
            aria-label={visao === 'dia' ? 'Próximo dia' : 'Próxima semana'}>›</button>

          <div role="group" aria-label="Visão da agenda" className="ml-auto lg:ml-3 flex rounded-lg border border-gray-200 overflow-hidden">
            {VISOES.map(([valor, nome]) => (
              <button key={valor} type="button" onClick={() => setVisao(valor)} aria-pressed={visao === valor}
                className={`min-h-[44px] mouse:min-h-[36px] px-3 text-sm transition-colors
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
            {['PENDENTE', 'CONFIRMADO', 'REALIZADO', 'FALTOU'].map(s => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`w-3 h-3 rounded-sm border-l-4 ${ESTILO_DO_BLOCO[s]}`} />{situacao(s).nome}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-gray-50 border border-gray-200" />Fora do expediente
            </span>
            {qtdSemRegistro > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />Aguarda o registro de presença
              </span>
            )}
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
                      const status = situacao(b.status)
                      return (
                        <div key={b.id} className="px-5 py-3.5 flex flex-wrap md:flex-nowrap items-center gap-x-4 gap-y-2">
                          <span className="text-xs text-gray-500 w-10 text-right flex-shrink-0">{paraHora(b.inicio)}</span>
                          <div className={`w-1 h-10 rounded-full flex-shrink-0 ${status.barra}`}/>
                          <div className="flex-1 min-w-[10rem] md:min-w-0">
                            <button type="button" onClick={() => setAberta(b)}
                              className={`inline-flex items-center min-h-[44px] mouse:min-h-0 text-left text-sm font-medium break-words hover:underline ${b.status === 'CANCELADO' ? 'text-gray-600 line-through' : 'text-gray-900'}`}>
                              {b.paciente?.usuario?.nome}<span className="sr-only">, ver detalhes</span>
                            </button>
                            <p className="text-xs text-gray-500 mt-0.5">{rotulos.tipo(b)} · {b.fim - b.inicio} min</p>
                          </div>
                          <div className="ml-auto flex flex-wrap justify-end items-center gap-2">
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${status.etiqueta}`}>{status.nome}</span>
                            {podeRegistrarPresenca(b, agora) && (
                              <>
                                <button type="button" onClick={() => handleCompareceu(b)} aria-disabled={ocupado}
                                  className="min-h-[44px] mouse:min-h-[32px] text-xs text-green-700 border border-green-200 px-2.5 rounded-lg hover:bg-green-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
                                  Compareceu
                                </button>
                                <button type="button" onClick={() => handleFaltou(b)} aria-disabled={ocupado}
                                  className="min-h-[44px] mouse:min-h-[32px] text-xs text-gray-700 border border-gray-300 px-2.5 rounded-lg hover:bg-gray-100 aria-disabled:opacity-50 aria-disabled:cursor-wait">
                                  Faltou
                                </button>
                              </>
                            )}
                            {podeConfirmar(b, agora) && (
                              <button type="button" onClick={() => handleConfirmar(b)} aria-disabled={ocupado}
                                className="min-h-[44px] mouse:min-h-[32px] text-xs text-indigo-700 border border-indigo-200 px-2.5 rounded-lg hover:bg-indigo-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
                                Confirmar
                              </button>
                            )}
                            {podeCancelar(b, agora) && (
                              <button type="button" onClick={() => handleCancelar(b)} aria-disabled={ocupado}
                                className="min-h-[44px] mouse:min-h-[32px] text-xs text-red-600 border border-red-200 px-2.5 rounded-lg hover:bg-red-50 aria-disabled:opacity-50 aria-disabled:cursor-wait">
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
          podeRegistrar={podeRegistrarPresenca(aberta, agora)}
          podeConfirmar={podeConfirmar(aberta, agora)}
          podeCancelar={podeCancelar(aberta, agora)}
          ocupado={ocupado}
          onCompareceu={() => handleCompareceu(aberta)}
          onFaltou={() => handleFaltou(aberta)}
          onConfirmar={() => handleConfirmar(aberta)}
          onCancelar={() => handleCancelar(aberta)}
          onFechar={fecharJanela}
        />
      )}
    </DashboardLayout>
  )
}
