import React from 'react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { profissionalService } from '../../services/api'
import { useHorariosDisponiveis, useCriarAgendamento } from '../../hooks/useAgendamentos'
import DashboardLayout from '../../components/layout/DashboardLayout'
import FalhaAoCarregar, { semDados } from '../../components/FalhaAoCarregar'
import { mensagemDoErro } from '../../utils/sessao'
import { useTamanhoLetra, PADRAO } from '../../context/TamanhoLetraContext'
import { formatarReais } from '../../utils/formato'
import { nomeDaModalidade, localPublico } from '../../utils/endereco'
import { descreverDia } from '../../utils/agendaGrade'
import { dataNoPassado, resumoDosHorarios } from '../../utils/agendar'

// Anel que mostra onde está o foco do teclado (só aparece com Tab, não com o mouse)
const ANEL_DE_FOCO = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2'

const TIPOS_SESSAO = [
  { value: 'AVALIACAO_INICIAL', label: 'Avaliação inicial' },
  { value: 'ACOMPANHAMENTO',    label: 'Acompanhamento' },
  { value: 'TCC',               label: 'Terapia cognitivo-comportamental' },
  { value: 'PSICANALISE',       label: 'Psicanálise' }
]

// Abre o calendário ao clicar em qualquer parte do campo, e não só no ícone.
// showPicker existe nos navegadores atuais; nos antigos, o campo funciona como antes.
function abrirCalendario(e) {
  try { e.currentTarget.showPicker?.() } catch { /* sem suporte: comportamento padrão */ }
}

// Data de hoje no fuso de quem usa. toISOString() daria a data em UTC,
// que depois das 21h em Brasília já é o dia seguinte.
function hojeLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function AgendarPage() {
  const navigate = useNavigate()
  const [etapa,        setEtapa]        = useState(1)
  const passosCompactos = useTamanhoLetra().nivel > PADRAO
  const [profissional, setProfissional] = useState(null)
  const [data,         setData]         = useState('')
  const [horario,      setHorario]      = useState('')
  const [tipoSessao,   setTipoSessao]   = useState('ACOMPANHAMENTO')
  const [erro,         setErro]         = useState('')
  const [sucesso,      setSucesso]      = useState(false)

  const consultaProf = useQuery({
    queryKey: ['profissionais'],
    queryFn: async () => {
      const { data } = await profissionalService.listar()
      return data.profissionais
    }
  })
  const { data: profissionais = [], isLoading: loadingProf } = consultaProf

  const hoje = hojeLocal()
  const dataPassada = dataNoPassado(data, hoje)
  const consultaHorarios = useHorariosDisponiveis(profissional?.id, dataPassada ? '' : data)
  const { data: horarios = [], isLoading: loadingHorarios } = consultaHorarios
  const { mutateAsync: criarAgendamento, isPending } = useCriarAgendamento()

  // Quando o passo muda (ou a consulta é marcada), o foco vai para o título do passo novo.
  // Sem isso, o botão que tinha o foco ("Continuar") some, o foco volta para o começo da página
  // e quem usa o teclado teria de passar pelo menu inteiro de novo. O leitor de tela lê o título novo.
  const tituloRef = useRef(null)
  const passo = sucesso ? 'pronto' : etapa
  const passoAnterior = useRef(passo)
  useEffect(() => {
    if (passoAnterior.current === passo) return // ao abrir a página, o foco fica onde está
    passoAnterior.current = passo
    tituloRef.current?.focus()
  }, [passo])

  // Enquanto o pedido vai ao servidor, "Confirmar" fica com aria-disabled em vez de disabled:
  // um botão disabled perde o foco, e, se o servidor recusar (horário já ocupado), quem usa o
  // teclado ficaria sem saber onde está. O ref barra o segundo clique antes de a tela atualizar.
  const enviando = useRef(false)
  async function confirmar() {
    if (enviando.current) return
    enviando.current = true
    setErro('')
    try {
      await criarAgendamento({ profissionalId: profissional.id, dataHora: `${data}T${horario}:00`, tipoSessao })
      setSucesso(true)
    } catch (err) {
      setErro(mensagemDoErro(err, 'Erro ao criar agendamento.'))
    } finally {
      enviando.current = false
    }
  }

  if (sucesso) {
    return (
      <DashboardLayout titulo="Agendar consulta">
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center">
            <svg className="w-7 h-7 text-green-600" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h2 ref={tituloRef} tabIndex={-1} className="text-lg font-medium text-gray-900 focus:outline-none">Consulta agendada!</h2>
          {/* O envio de e-mail e de lembretes ainda é simulado: a tela não promete o que não acontece */}
          <p className="text-sm text-gray-500 text-center max-w-xs">A consulta já aparece em Minhas consultas. Lá você acompanha a situação dela e pode cancelar, se precisar.</p>
          <button type="button" onClick={() => navigate('/paciente/consultas')}
            className={`mt-2 px-6 py-2.5 min-h-[44px] mouse:min-h-0 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 ${ANEL_DE_FOCO}`}>
            Ver minhas consultas
          </button>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout titulo="Agendar consulta">
      {/* Passos do agendamento. aria-current diz ao leitor de tela em qual passo a pessoa está;
          o círculo (número ou ✓) é só visual, e o leitor de tela lê os nomes.
          Com a letra maior que o padrão no celular, ou numa tela com menos de 360 px (como 320 px), os três
          nomes não cabem na linha: aparece só o do passo atual (os outros continuam lidos pelo leitor de tela).
          A regra da tela estreita está no index.css (passo-flexivel e passo-so-leitor). */}
      <ol aria-label="Passos do agendamento" className="flex items-center gap-2">
        {[1,2,3].map(n => (
          <li key={n} aria-current={n === etapa ? 'step' : undefined}
            className={`relative flex items-center gap-2 ${passosCompactos ? 'flex-auto sm:flex-1' : 'flex-1 passo-flexivel'}`}>
            <div aria-hidden="true" className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0
              ${n <= etapa ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
              {n < etapa ? '✓' : n}
            </div>
            <span className={`text-xs ${n === etapa ? 'text-indigo-600 font-medium' : 'text-gray-400'}
              ${n === etapa ? '' : passosCompactos ? 'sr-only sm:not-sr-only' : 'passo-so-leitor'}`}>
              {n === 1 ? 'Profissional' : n === 2 ? 'Horário' : 'Confirmação'}
            </span>
            {n < 3 && <div aria-hidden="true" className={`flex-1 h-px ${n < etapa ? 'bg-indigo-300' : 'bg-gray-200'}`}/>}
          </li>
        ))}
      </ol>

      {etapa === 1 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 id="titulo-profissional" ref={tituloRef} tabIndex={-1} className="text-sm font-medium text-gray-900 mb-4 focus:outline-none">Escolha o profissional</h2>
          {loadingProf ? <p className="text-sm text-gray-500">Carregando...</p> :
           semDados(consultaProf) ? <FalhaAoCarregar consulta={consultaProf} oQue="os profissionais"/> :
           profissionais.length === 0 ? <p className="text-sm text-gray-600">Nenhum profissional disponível no momento.</p> : (
            // Cada cartão é um botão: o Tab chega nele, e Enter ou Espaço escolhem.
            // aria-pressed diz ao leitor de tela qual está escolhido. Dentro de um botão vão só texto e
            // elementos de linha, como <span> (um <div> ou <p> ali não é HTML válido): por isso os <span className="block">.
            // Dia 29: o cartão mostra também a forma de atendimento e o bairro e a cidade do consultório.
            // A apresentação fica embaixo, fora do botão: dentro dele, viraria parte do nome que o leitor de
            // tela lê em cada cartão (até 500 caracteres).
            <div role="group" aria-labelledby="titulo-profissional" className="flex flex-col gap-3">
              {profissionais.map(p => {
                const escolhido = profissional?.id === p.id
                const onde = [nomeDaModalidade(p.modalidade), localPublico(p)].filter(Boolean).join(' · ')
                return (
                  <div key={p.id} className={`border rounded-xl transition-all
                      ${escolhido ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500' : 'border-gray-200 hover:border-gray-300'}`}>
                    {/* Anel de foco por dentro (ring-inset): por fora, ele cobriria a apresentação logo abaixo */}
                    <button type="button" aria-pressed={escolhido} onClick={() => setProfissional(p)}
                      className="w-full text-left rounded-xl p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500">
                      <span className="flex flex-wrap md:flex-nowrap items-center gap-3">
                        <span aria-hidden="true" className="w-10 h-10 rounded-full bg-green-100 text-green-700 text-sm font-medium flex items-center justify-center flex-shrink-0">
                          {p.usuario?.nome?.split(' ').slice(0,2).map(n=>n[0]).join('')}
                        </span>
                        <span className="flex-1 min-w-[10rem]">
                          <span className="block text-sm font-medium text-gray-900">{p.usuario?.nome}</span>
                          <span className="block text-xs text-gray-400">{p.especialidade?.replace(/_/g,' ')} · CRP {p.crp}</span>
                          {onde && <span className="block text-xs text-gray-500 mt-0.5 break-words">{onde}</span>}
                        </span>
                        <span className="ml-auto whitespace-nowrap text-sm font-medium text-indigo-600">{formatarReais(p.valorSessao)}/sessão</span>
                      </span>
                    </button>
                    {p.bio && <p className="px-4 pb-4 text-xs text-gray-600 max-w-prose break-words whitespace-pre-line">{p.bio}</p>}
                  </div>
                )
              })}
            </div>
          )}
          <button type="button" disabled={!profissional} onClick={() => setEtapa(2)}
            className={`mt-5 w-full py-2.5 min-h-[44px] mouse:min-h-0 bg-indigo-600 disabled:opacity-40 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 ${ANEL_DE_FOCO}`}>
            Continuar <span aria-hidden="true">→</span>
          </button>
        </div>
      )}

      {etapa === 2 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 ref={tituloRef} tabIndex={-1} className="text-sm font-medium text-gray-900 mb-4 focus:outline-none">Escolha a data e o horário</h2>
          <div className="mb-4">
            <label htmlFor="data-consulta" className="block text-xs font-medium text-gray-500 mb-1">Data</label>
            <input id="data-consulta" type="date" value={data} min={hoje}
              onClick={abrirCalendario}
              onChange={e => { setData(e.target.value); setHorario('') }}
              className="w-full cursor-pointer border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"/>
          </div>
          {data && (
            <div className="mb-4">
              <p id="rotulo-horarios" className="block text-xs font-medium text-gray-500 mb-2">Horários disponíveis</p>
              {/* aria-live: o leitor de tela fala o aviso quando ele muda, sem a pessoa precisar procurar */}
              <div aria-live="polite">
                {dataPassada ? <p className="text-xs text-gray-400">Escolha uma data a partir de hoje.</p> :
                 loadingHorarios ? <p className="text-xs text-gray-400">Buscando horários...</p> :
                 semDados(consultaHorarios) ? <FalhaAoCarregar consulta={consultaHorarios} oQue="os horários"/> :
                 horarios.length === 0 ? <p className="text-xs text-gray-400">Nenhum horário disponível nesta data.</p> :
                 <p className="sr-only">{resumoDosHorarios(horarios)}</p>}
              </div>
              {!dataPassada && !loadingHorarios && horarios.length > 0 && (
                <div role="group" aria-labelledby="rotulo-horarios" className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-4 gap-2">
                  {horarios.map(h => (
                    // min-h-[44px]: área de toque confortável no celular e em tela de toque; a partir de 640 px com mouse, a altura de antes
                    <button key={h.hora} type="button" disabled={!h.disponivel} aria-pressed={horario === h.hora}
                      onClick={() => setHorario(h.hora)}
                      className={`min-h-[44px] mouse:min-h-0 py-2 rounded-lg text-xs font-medium transition-all ${ANEL_DE_FOCO}
                        ${!h.disponivel ? 'bg-gray-50 text-gray-300 cursor-not-allowed line-through' :
                          horario === h.hora ? 'bg-indigo-600 text-white' :
                          'bg-gray-50 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600 border border-gray-200'}`}>
                      {h.hora}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="mb-5">
            <label htmlFor="tipo-sessao" className="block text-xs font-medium text-gray-500 mb-1">Tipo de sessão</label>
            <select id="tipo-sessao" value={tipoSessao} onChange={e => setTipoSessao(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
              {TIPOS_SESSAO.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setEtapa(1)}
              className={`flex-1 py-2.5 min-h-[44px] mouse:min-h-0 border border-gray-200 text-sm text-gray-600 rounded-lg hover:bg-gray-50 ${ANEL_DE_FOCO}`}>
              <span aria-hidden="true">←</span> Voltar
            </button>
            <button type="button" disabled={!data || !horario} onClick={() => setEtapa(3)}
              className={`flex-[2] py-2.5 min-h-[44px] mouse:min-h-0 bg-indigo-600 disabled:opacity-40 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 ${ANEL_DE_FOCO}`}>
              Continuar <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}

      {etapa === 3 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h2 ref={tituloRef} tabIndex={-1} className="text-sm font-medium text-gray-900 mb-4 focus:outline-none">Confirmar agendamento</h2>
          <div className="bg-gray-50 rounded-lg p-4 mb-5 space-y-2">
            <div className="flex justify-between gap-3 text-xs"><span className="text-gray-500">Profissional</span><span className="font-medium text-right">{profissional?.usuario?.nome}</span></div>
            <div className="flex justify-between gap-3 text-xs"><span className="text-gray-500">Data</span><span className="font-medium text-right">{descreverDia(data)}</span></div>
            <div className="flex justify-between gap-3 text-xs"><span className="text-gray-500">Horário</span><span className="font-medium text-right">{horario} · {profissional?.duracaoPadrao} min</span></div>
            <div className="flex justify-between gap-3 text-xs"><span className="text-gray-500">Sessão</span><span className="font-medium text-right">{TIPOS_SESSAO.find(t=>t.value===tipoSessao)?.label}</span></div>
            <div className="flex justify-between text-xs pt-2 border-t border-gray-200">
              <span className="text-gray-500 font-medium">Total</span>
              <span className="text-indigo-600 font-semibold text-sm">{formatarReais(profissional?.valorSessao)}</span>
            </div>
          </div>
          {/* role="alert": o leitor de tela fala o erro assim que ele aparece */}
          {erro && <div role="alert" className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-xs text-red-700 mb-4">{erro}</div>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setEtapa(2)}
              className={`flex-1 py-2.5 min-h-[44px] mouse:min-h-0 border border-gray-200 text-sm text-gray-600 rounded-lg hover:bg-gray-50 ${ANEL_DE_FOCO}`}>
              <span aria-hidden="true">←</span> Voltar
            </button>
            <button type="button" onClick={confirmar} aria-disabled={isPending}
              className={`flex-[2] py-2.5 min-h-[44px] mouse:min-h-0 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 ${ANEL_DE_FOCO}
                ${isPending ? 'opacity-50 cursor-wait' : ''}`}>
              {isPending ? 'Confirmando...' : <>Confirmar <span aria-hidden="true">→</span></>}
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}