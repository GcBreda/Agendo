import React, { useRef, useState } from 'react'
import { useAgendamentos } from '../../hooks/useAgendamentos'
import { useProntuarios, useVersoes, useSalvarProntuario } from '../../hooks/useProntuarios'
import DashboardLayout from '../../components/layout/DashboardLayout'
import FalhaAoCarregar, { semDados } from '../../components/FalhaAoCarregar'
import Janela from '../../components/Janela'
import { sessoesRealizadas } from '../../utils/situacao'
import { nomeDoTipo } from '../../utils/formato'
import { mensagemDoErro } from '../../utils/sessao'

const FUSO = { timeZone: 'America/Sao_Paulo' }
const formatarData = iso => new Date(iso).toLocaleDateString('pt-BR', { ...FUSO, day: '2-digit', month: '2-digit', year: 'numeric' })
const formatarHora = iso => new Date(iso).toLocaleTimeString('pt-BR', { ...FUSO, hour: '2-digit', minute: '2-digit' })
const CAMPO = 'w-full min-h-[44px] mouse:min-h-0 px-3 py-2.5 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:border-indigo-500 focus:bg-white'

// ── Janela de anotação: nova (sessoes = as que faltam anotar) ou edição (prontuario) ──
function JanelaAnotacao({ paciente, sessoes, prontuario, onFechar }) {
  const inicial = { anotacoes: prontuario?.anotacoes || '', cid: prontuario?.cid || '', lembretes: prontuario?.lembretes || '' }
  const [form, setForm] = useState(inicial)
  const [agendamentoId, setAgendamentoId] = useState(sessoes?.[0]?.id)
  const [erro, setErro] = useState('')
  const { mutateAsync, isPending } = useSalvarProntuario(paciente.id)
  const enviando = useRef(false)
  const mudou = Object.keys(inicial).some(c => form[c] !== inicial[c])
  const campo = nome => ({ id: `pront-${nome}`, value: form[nome], onChange: e => setForm(f => ({ ...f, [nome]: e.target.value })) })

  function fechar() {
    if (isPending || (mudou && !window.confirm('Fechar sem salvar? O que você escreveu será perdido.'))) return
    onFechar()
  }

  async function salvar(e) {
    e.preventDefault()
    if (enviando.current) return
    if (!form.anotacoes.trim()) { setErro('Escreva as anotações da sessão.'); document.getElementById('pront-anotacoes')?.focus(); return }
    enviando.current = true
    setErro('')
    try {
      await mutateAsync(prontuario ? { id: prontuario.id, versaoAtual: prontuario.versaoAtual, ...form } : { agendamentoId, ...form })
      onFechar()
    } catch (err) {
      setErro(mensagemDoErro(err, 'Não foi possível salvar. Seu texto continua aqui: tente de novo.'))
    } finally { enviando.current = false }
  }

  return (
    <Janela titulo={prontuario ? 'Editar anotação' : 'Nova anotação'} onFechar={fechar}
      subtitulo={prontuario ? `${paciente.nome} · sessão de ${formatarData(prontuario.dataHora)}` : paciente.nome}>
      <form onSubmit={salvar} noValidate className="space-y-4">
        {!prontuario && (
          <div>
            <label htmlFor="pront-sessao" className="block text-sm font-medium text-gray-700 mb-1">Sessão</label>
            <select id="pront-sessao" value={agendamentoId} onChange={e => setAgendamentoId(e.target.value)} className={CAMPO}>
              {sessoes.map(ag => <option key={ag.id} value={ag.id}>{formatarData(ag.dataHora)}, {formatarHora(ag.dataHora)} · {nomeDoTipo(ag.tipoSessao)}</option>)}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="pront-anotacoes" className="block text-sm font-medium text-gray-700 mb-1">Anotações da sessão</label>
          <textarea {...campo('anotacoes')} data-foco rows={8} maxLength={20000} className={CAMPO}/>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pront-cid" className="block text-sm font-medium text-gray-700 mb-1">CID (opcional)</label>
            <input {...campo('cid')} maxLength={20} autoComplete="off" className={CAMPO}/>
          </div>
          <div>
            <label htmlFor="pront-lembretes" className="block text-sm font-medium text-gray-700 mb-1">Lembrete (opcional)</label>
            <input {...campo('lembretes')} maxLength={500} autoComplete="off" className={CAMPO}/>
          </div>
        </div>
        <p className="text-sm text-gray-600 max-w-prose">
          {prontuario ? 'Salvar cria uma versão nova. A anterior continua no histórico.' : 'Depois de salva, a anotação pode ser editada, mas não apagada.'}
        </p>
        {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={fechar} className="px-4 min-h-[44px] mouse:min-h-[36px] border border-gray-200 text-sm text-gray-700 rounded-lg hover:bg-gray-50">Cancelar</button>
          <button type="submit" aria-disabled={isPending || (!!prontuario && !mudou)}
            className="px-4 min-h-[44px] mouse:min-h-[36px] bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 aria-disabled:opacity-60">
            {isPending ? 'Salvando…' : 'Salvar anotação'}
          </button>
        </div>
      </form>
    </Janela>
  )
}

// O texto de uma versão, igual na lista e no histórico
function Conteudo({ versao }) {
  if (versao.ilegivel) return <p className="text-sm text-red-600 max-w-prose">Não foi possível abrir esta anotação: o conteúdo guardado não passou na conferência de integridade. Avise a pessoa responsável pelo sistema.</p>
  return <>
    {versao.cid && <p className="text-sm text-gray-600 mb-1">CID: {versao.cid}</p>}
    <p className="text-sm text-gray-800 max-w-prose leading-relaxed whitespace-pre-line break-words">{versao.anotacoes}</p>
    {versao.lembretes && <p className="mt-2 text-sm text-indigo-700 max-w-prose break-words"><span className="font-medium">Lembrete:</span> {versao.lembretes}</p>}
  </>
}

function JanelaHistorico({ paciente, prontuario, onFechar }) {
  const consulta = useVersoes(prontuario.id)
  return (
    <Janela titulo="Histórico da anotação" subtitulo={`${paciente.nome} · sessão de ${formatarData(prontuario.dataHora)}`} onFechar={onFechar}>
      <FalhaAoCarregar consulta={consulta} oQue="o histórico"/>
      {consulta.isLoading && <p role="status" className="text-sm text-gray-600">Carregando…</p>}
      <ol className="divide-y divide-gray-100">
        {(consulta.data || []).map((v, i) => (
          <li key={v.numero} className="py-3 first:pt-0">
            <h3 className="text-sm font-medium text-gray-900 mb-1">Versão {v.numero}{i === 0 ? ' (atual)' : ''} · {formatarData(v.criadoEm)}, {formatarHora(v.criadoEm)}</h3>
            <Conteudo versao={v}/>
          </li>
        ))}
      </ol>
    </Janela>
  )
}

// ── Página principal ─────────────────────────────────────────
export default function ProntuariosPage() {
  const consultas = useAgendamentos()
  const { data: agendamentos = [], isLoading } = consultas

  const [pacienteSelecionado, setPacienteSelecionado] = useState(null)
  const [janela,              setJanela]              = useState(null) // { tipo: 'nova' | 'editar' | 'historico', prontuario }
  const [busca,               setBusca]               = useState('')

  // Pacientes únicos, tirados das consultas. "Sessões" conta só as realizadas:
  // consulta futura, cancelada ou com falta não é sessão (utils/situacao.js).
  const agora = new Date()
  const porPaciente = agendamentos.reduce((acc, ag) => {
    const id = ag.pacienteId
    if (!acc[id]) {
      acc[id] = { id, nome: ag.paciente?.usuario?.nome || 'Paciente', consultas: [] }
    }
    acc[id].consultas.push(ag)
    return acc
  }, {})
  const pacientes = Object.values(porPaciente)
    .map(({ consultas, ...p }) => {
      const { quantidade, ultima } = sessoesRealizadas(consultas, agora)
      return { ...p, sessoes: quantidade, ultimaSessao: ultima }
    })
    .filter(p => p.nome.toLowerCase().includes(busca.toLowerCase()))

  // O servidor confere vínculo e consentimento e registra cada leitura (prontuario.controller.js)
  const consultaPront = useProntuarios(pacienteSelecionado?.id)
  const { data: prontuarios = [], isLoading: loadingPront, isError: erroPront, error: motivoDoErro } = consultaPront
  const resposta = motivoDoErro?.response
  const semConsentimento = resposta?.data?.codigo === 'SEM_CONSENTIMENTO'
  const semVinculo = resposta?.status === 403 && !semConsentimento
  const semChave = resposta?.status === 503

  // Só dá para anotar depois que as anotações carregaram: sem a lista, não se sabe
  // quais sessões já têm anotação (e o botão levaria a um erro).
  const anotacoesCarregadas = !!pacienteSelecionado && !loadingPront && !erroPront

  // Sessões realizadas do paciente escolhido que ainda não têm anotação
  const semProntuario = anotacoesCarregadas
    ? agendamentos.filter(ag =>
        ag.pacienteId === pacienteSelecionado.id &&
        ag.status === 'REALIZADO' &&
        !prontuarios.find(p => p.agendamentoId === ag.id)
      ).sort((a, b) => new Date(b.dataHora) - new Date(a.dataHora))
    : []

  const iniciais = (nome) => nome?.split(' ').slice(0,2).map(n=>n[0]).join('').toUpperCase()

  // Sem dados do servidor, nada de "0 consultas": só o aviso
  if (semDados(consultas)) {
    return <DashboardLayout titulo="Prontuários"><FalhaAoCarregar consulta={consultas} oQue="as consultas"/></DashboardLayout>
  }

  return (
    <DashboardLayout titulo="Prontuários">
      <FalhaAoCarregar consulta={consultas} oQue="as consultas"/>

      {janela?.tipo === 'nova' && <JanelaAnotacao paciente={pacienteSelecionado} sessoes={semProntuario} onFechar={() => setJanela(null)}/>}
      {janela?.tipo === 'editar' && <JanelaAnotacao paciente={pacienteSelecionado} prontuario={janela.prontuario} onFechar={() => setJanela(null)}/>}
      {janela?.tipo === 'historico' && <JanelaHistorico paciente={pacienteSelecionado} prontuario={janela.prontuario} onFechar={() => setJanela(null)}/>}

      {/* Celular (abaixo de 768 px): uma coisa por vez. Sem paciente escolhido, só a lista;
          com paciente escolhido, só a ficha, com botão para voltar. A partir de md, lado a lado como antes. */}
      <div className="md:flex gap-5 md:h-full">

        {/* Lista de pacientes */}
        <div className={`w-full md:w-56 flex-shrink-0 ${pacienteSelecionado ? 'hidden md:block' : ''}`}>
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <h2 className="text-sm font-medium text-gray-900 mb-2">Pacientes</h2>
              <input
                aria-label="Buscar paciente"
                value={busca}
                onChange={e => setBusca(e.target.value)}
                placeholder="Buscar..."
                className="min-h-[44px] mouse:min-h-0 w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {isLoading ? (
              <p className="text-xs text-gray-400 px-4 py-4">Carregando...</p>
            ) : pacientes.length === 0 ? (
              <p className="text-xs text-gray-400 px-4 py-4">Nenhum paciente encontrado</p>
            ) : (
              // Rolagem própria (500 px) só a partir de 1024 px, com a ficha ao lado. No celular, em pé ou
              // deitado, a lista cresce e a página rola: antes, a caixa rolava dentro de uma página que
              // também rolava, e no celular deitado ficava mais alta que a tela.
              <div className="divide-y divide-gray-100 lg:max-h-[500px] lg:overflow-y-auto">
                {pacientes.map(p => (
                  <button key={p.id} onClick={() => setPacienteSelecionado(p)}
                    className={`w-full px-4 py-3 flex items-center gap-2.5 text-left transition-colors
                      ${pacienteSelecionado?.id === p.id ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0
                      ${pacienteSelecionado?.id === p.id ? 'bg-indigo-200 text-indigo-800' : 'bg-gray-100 text-gray-600'}`}>
                      {iniciais(p.nome)}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-medium break-words ${pacienteSelecionado?.id === p.id ? 'text-indigo-700' : 'text-gray-900'}`}>
                        {p.nome}
                      </p>
                      <p className="text-xs text-gray-600">{p.sessoes} {p.sessoes === 1 ? 'sessão' : 'sessões'}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Prontuário do paciente */}
        <div className={`flex-1 min-w-0 ${pacienteSelecionado ? '' : 'hidden md:block'}`}>
          {!pacienteSelecionado ? (
            <div className="bg-white border border-gray-200 rounded-xl flex items-center justify-center h-64">
              <div className="text-center">
                <p className="text-sm text-gray-400">Selecione um paciente para ver o prontuário</p>
              </div>
            </div>
          ) : (
            <>
              {/* Só no celular: volta para a lista (apenas limpa a seleção; nada é buscado nem gravado) */}
              <button type="button" onClick={() => setPacienteSelecionado(null)}
                aria-label="Voltar para a lista de pacientes"
                className="md:hidden -ml-1 mb-2 px-1 py-2.5 min-h-[44px] mouse:min-h-0 text-sm font-medium text-indigo-600 hover:text-indigo-800">
                ← Pacientes
              </button>

              {/* Cabeçalho do paciente. No celular, o aviso e o botão de nova anotação descem para a linha de baixo. */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 mb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 text-base font-medium flex items-center justify-center flex-shrink-0">
                    {iniciais(pacienteSelecionado.nome)}
                  </div>
                  {/* base de 10rem: com a letra maior, o bloco da direita desce em vez de espremer o nome */}
                  <div className="min-w-0 flex-[1_1_10rem]">
                    <h2 className="text-sm font-medium text-gray-900 break-words">{pacienteSelecionado.nome}</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {pacienteSelecionado.sessoes === 0
                        ? 'Nenhuma sessão realizada ainda'
                        : `${pacienteSelecionado.sessoes} ${pacienteSelecionado.sessoes === 1 ? 'sessão realizada' : 'sessões realizadas'} · última em ${formatarData(pacienteSelecionado.ultimaSessao)}`}
                    </p>
                  </div>
                  {semProntuario.length > 0 && (
                    <div className="w-full sm:w-auto sm:text-right">
                      <p className="text-xs text-amber-700 mb-1">{semProntuario.length} {semProntuario.length === 1 ? 'sessão' : 'sessões'} sem anotação</p>
                      <button onClick={() => setJanela({ tipo: 'nova' })}
                        className="min-h-[44px] mouse:min-h-0 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                        + Nova anotação
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Anotações */}
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-gray-900">Anotações de sessão</h2>
                  {anotacoesCarregadas && (
                    <span className="text-xs text-gray-500">{prontuarios.length} registro{prontuarios.length !== 1 ? 's' : ''}</span>
                  )}
                </div>

                {/* aria-live: o leitor de tela avisa quando "Carregando..." vira a mensagem ou a lista */}
                <div aria-live="polite">
                  {loadingPront ? (
                    <div className="px-5 py-8 text-center text-sm text-gray-500">Carregando...</div>
                  ) : semConsentimento || semVinculo || semChave ? (
                    <div className="px-5 py-8">
                      <p className="text-sm font-medium text-gray-900">
                        {semConsentimento ? 'O paciente não aceitou o termo do prontuário' : semVinculo ? 'Prontuário fechado para este paciente' : 'O prontuário está indisponível agora'}
                      </p>
                      <p className="text-sm text-gray-700 mt-1 max-w-prose">
                        {semConsentimento ? 'Ele ainda não aceitou, ou revogou o aceite. Quem decide é ele, no próprio login, em Configurações > Prontuário. O que já foi escrito continua guardado.'
                          : semVinculo ? 'Ele abre depois que você confirma uma consulta desta pessoa ou registra que ela compareceu, na Agenda. O seu cadastro também precisa estar aprovado.'
                          : 'A chave que protege as anotações não está configurada no servidor. Avise a pessoa responsável pelo sistema.'}
                      </p>
                    </div>
                  ) : semDados(consultaPront) ? (
                    <div className="p-5"><FalhaAoCarregar consulta={consultaPront} oQue="as anotações"/></div>
                  ) : prontuarios.length === 0 ? (
                    <div className="px-5 py-10 text-center">
                      <p className="text-sm text-gray-400 mb-3">Nenhuma anotação registrada</p>
                      {semProntuario.length > 0 && (
                        <button onClick={() => setJanela({ tipo: 'nova' })}
                          className="inline-flex items-center min-h-[44px] mouse:min-h-0 text-sm text-indigo-600 hover:underline">
                          Criar primeira anotação →
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {prontuarios.map(pront => (
                        <article key={pront.id} aria-label={`Sessão de ${formatarData(pront.dataHora)}`} className="px-5 py-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div>
                              <h3 className="text-sm font-medium text-gray-900">Sessão de {formatarData(pront.dataHora)}</h3>
                              <p className="text-xs text-gray-600">{nomeDoTipo(pront.tipoSessao)}{pront.versaoAtual > 1 && ` · editada em ${formatarData(pront.atualizadoEm)}`}</p>
                            </div>
                            <div className="flex gap-2">
                              {pront.versaoAtual > 1 && (
                                <button type="button" onClick={() => setJanela({ tipo: 'historico', prontuario: pront })}
                                  className="min-h-[44px] mouse:min-h-[32px] px-3 text-xs text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50">Histórico</button>
                              )}
                              {!pront.ilegivel && (
                                <button type="button" onClick={() => setJanela({ tipo: 'editar', prontuario: pront })}
                                  className="min-h-[44px] mouse:min-h-[32px] px-3 text-xs text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-50">Editar</button>
                              )}
                            </div>
                          </div>
                          <Conteudo versao={pront}/>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}