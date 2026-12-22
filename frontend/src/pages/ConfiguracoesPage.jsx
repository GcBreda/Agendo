import React, { useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import PainelConsentimento from '../components/PainelConsentimento'
import DashboardLayout from '../components/layout/DashboardLayout'
import { useMeuCadastro } from '../hooks/useMeuCadastro'
import { useMeuPerfilProfissional } from '../hooks/useMeuPerfil'
import { pacienteService, profissionalService } from '../services/api'
import {
  nomeDoPerfil, formularioDoPaciente, formularioDoProfissional, corpoDoPaciente, corpoDoProfissional,
  errosDaResposta, contadorDaBio, atendePresencial, MODALIDADES, UFS, CAMPOS_DO_ENDERECO, LIMITE_BIO,
} from '../utils/configuracoes'

const MENU = [
  { id: 'perfil',     label: 'Perfil',         icon: '👤' },
  { id: 'prontuario', label: 'Prontuário',      icon: '📋', so: 'PACIENTE' },
  { id: 'seguranca',  label: 'Segurança',       icon: '🔒' },
  { id: 'notif',      label: 'Notificações',    icon: '🔔' },
  { id: 'pagamento',  label: 'Pagamento',       icon: '💳' },
  { id: 'danger',     label: 'Zona de perigo',  icon: '⚠️' },
]

// Desde o Dia 28, o Perfil grava no servidor (PATCH /api/pacientes/me e /api/profissionais/me), e
// "Alterações salvas." só aparece depois que o servidor confirma. Senha, lembretes e pagamento ainda
// não têm rota: antes, os botões mostravam "Salvo com sucesso!" sem salvar; agora aparecem desligados
// e marcados "Em breve".

function AvisoEmConstrucao() {
  return (
    // Sem margem embaixo: o <main> do DashboardLayout já separa os blocos com gap-4
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="text-sm font-medium text-amber-800">Parte desta página ainda está em construção</p>
      <p className="text-xs text-amber-700 mt-0.5 max-w-prose">
        O que aparece como “Em breve” ainda não funciona e não muda nada na sua conta.
      </p>
    </div>
  )
}

// Etiqueta no lugar de um interruptor que ainda não liga nada
function EmBreve() {
  return (
    <span className="inline-flex items-center whitespace-nowrap text-xs font-medium text-gray-600 bg-gray-100 border border-gray-200 px-2.5 py-1 rounded-full">
      Em breve
    </span>
  )
}

// Botão de uma ação que ainda não existe: desligado, com o nome da ação e "Em breve".
// flex-wrap + max-w-full: em tela estreita com letra maior, "Em breve" desce para a linha de baixo
// em vez de passar da borda.
function BotaoEmBreve({ children }) {
  return (
    <button type="button" disabled
      className="min-h-[44px] mouse:min-h-[36px] max-w-full inline-flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 text-left text-xs font-medium text-gray-600 bg-gray-100 border border-gray-200 rounded-lg cursor-not-allowed">
      {children}
      <span className="whitespace-nowrap rounded-full bg-white border border-gray-200 px-2 py-0.5 font-normal">Em breve</span>
    </button>
  )
}

function SectionCard({ title, children }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 mb-4">
      <h3 className="text-sm font-medium text-gray-900 mb-4 pb-3 border-b border-gray-100">{title}</h3>
      {children}
    </div>
  )
}

function Row({ label, sub, children }) {
  return (
    // flex-wrap + texto com base de 9rem: com a letra maior, o botão desce para baixo do texto
    // em vez de empurrar a linha para fora da tela. No tamanho padrão, nada muda.
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 border-b border-gray-100 last:border-0">
      <div className="min-w-0 flex-[1_1_9rem]">
        <p className="text-sm font-medium text-gray-800">{label}</p>
        {sub && <p className="text-xs text-gray-500 mt-0.5 break-words">{sub}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}

// O rótulo fica ligado ao campo (htmlFor + id), para o leitor de tela dizer o nome dele.
// readOnly: mostra um dado que ainda não dá para mudar. disabled: campo que ainda não funciona.
function Field({ label, readOnly, disabled, ...props }) {
  const id = useId()
  const travado = readOnly || disabled
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
      <input id={id} readOnly={readOnly} disabled={disabled} {...props}
        className={`w-full min-h-[44px] mouse:min-h-0 px-3 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-500
          ${travado ? 'bg-gray-100 text-gray-700' : 'bg-gray-50 focus:bg-white'} ${disabled ? 'cursor-not-allowed' : ''}`}/>
    </div>
  )
}

// ── Campos que salvam (Dia 28) ───────────────────────────────

// Campo de texto com rótulo, dica e erro ligados a ele: o leitor de tela lê o nome, a dica e o erro.
// O erro vem do servidor (422) e some quando a pessoa mexe no campo.
function CampoEditavel({ id, rotulo, valor, aoMudar, erro, dica, comoTexto = false, ...props }) {
  const idDica = dica ? `${id}-dica` : null
  const idErro = erro ? `${id}-erro` : null
  const descricao = [idDica, idErro].filter(Boolean).join(' ') || undefined
  const classe = `w-full min-h-[44px] mouse:min-h-0 px-3 py-2.5 text-sm border rounded-lg bg-gray-50 focus:bg-white focus:outline-none focus:border-indigo-500 ${erro ? 'border-red-400' : 'border-gray-200'}`
  const Tag = comoTexto ? 'textarea' : 'input'
  return (
    <div className="mb-4 min-w-0">
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">{rotulo}</label>
      <Tag id={id} value={valor} onChange={e => aoMudar(e.target.value)} aria-invalid={erro ? true : undefined}
        aria-describedby={descricao} className={classe} {...props}/>
      {dica && <p id={idDica} className="text-xs text-gray-500 mt-1 max-w-prose">{dica}</p>}
      {erro && <p id={idErro} className="text-xs text-red-600 mt-1">{erro}</p>}
    </div>
  )
}

// Estado de um formulário que salva no servidor. "Alterações salvas." só depois da resposta;
// em 422, a mensagem de cada campo; em qualquer outro erro, uma mensagem geral, sem detalhe técnico.
// A trava (ref) evita dois pedidos com dois toques rápidos no botão.
function useFormulario(inicial, enviar) {
  const [form, setForm] = useState(inicial)
  const [estado, setEstado] = useState({ salvando: false, salvo: false, erros: {}, geral: null })
  const enviando = useRef(false)
  const prefixo = useId()
  const idDe = nome => `${prefixo}-${nome}`

  function mudar(nome, valor) {
    setForm(f => ({ ...f, [nome]: valor }))
    setEstado(e => ({ ...e, salvo: false, erros: { ...e.erros, [nome]: undefined } }))
  }

  async function salvar(evento, corpo) {
    evento.preventDefault()
    if (enviando.current) return
    enviando.current = true
    setEstado({ salvando: true, salvo: false, erros: {}, geral: null })
    try {
      setForm(await enviar(corpo))
      setEstado({ salvando: false, salvo: true, erros: {}, geral: null })
    } catch (erro) {
      const { campos, geral } = errosDaResposta(erro)
      setEstado({ salvando: false, salvo: false, erros: campos, geral })
      // O foco vai para o primeiro campo com erro, para quem usa teclado ou leitor de tela
      const primeiro = Object.keys(campos)[0]
      if (primeiro) setTimeout(() => document.getElementById(idDe(primeiro))?.focus(), 0)
    } finally {
      enviando.current = false
    }
  }

  // Props comuns de um campo: id, valor, mudança e erro
  const campo = nome => ({ id: idDe(nome), valor: form[nome], aoMudar: valor => mudar(nome, valor), erro: estado.erros[nome] })
  return { form, mudar, estado, salvar, campo, idDe }
}

// O aviso fica sempre na página (vazio quando não há o que dizer), para o leitor de tela anunciar a mudança
function RodapeDoFormulario({ estado }) {
  const mensagem = estado.salvo ? 'Alterações salvas.' : estado.geral || ''
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 mt-2">
      <p role="status" className={`text-sm max-w-prose ${estado.salvo ? 'text-green-700' : 'text-red-600'}`}>{mensagem}</p>
      <button type="submit" aria-disabled={estado.salvando || undefined}
        className="min-h-[44px] mouse:min-h-[36px] px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 aria-disabled:opacity-60 aria-disabled:cursor-wait">
        {estado.salvando ? 'Salvando…' : 'Salvar alterações'}
      </button>
    </div>
  )
}

function FormularioPaciente({ cadastro }) {
  const queryClient = useQueryClient()
  const { form, estado, salvar, campo } = useFormulario(formularioDoPaciente(cadastro), async corpo => {
    const { data } = await pacienteService.salvarMeuCadastro(corpo)
    queryClient.setQueryData(['meu-cadastro'], data.paciente)
    return formularioDoPaciente(data.paciente) // o que o servidor gravou (sem espaços nas pontas)
  })
  return (
    <form onSubmit={e => salvar(e, corpoDoPaciente(form))} noValidate>
      <div className="grid grid-cols-1 xl:grid-cols-2 xl:gap-3">
        <CampoEditavel {...campo('telefone')} rotulo="Telefone (opcional)" type="tel" inputMode="tel" autoComplete="tel" maxLength={20}/>
        <CampoEditavel {...campo('planoSaude')} rotulo="Plano de saúde (opcional)" maxLength={100} autoComplete="off"
          dica="Deixe em branco se a consulta é particular."/>
      </div>
      <RodapeDoFormulario estado={estado}/>
    </form>
  )
}

function FormularioProfissional({ perfil }) {
  const queryClient = useQueryClient()
  const tinhaEndereco = Boolean(perfil?.enderecoRua)
  const { form, mudar, estado, salvar, campo, idDe } = useFormulario(formularioDoProfissional(perfil), async corpo => {
    const { data } = await profissionalService.salvarMeuPerfil(corpo)
    queryClient.setQueryData(['meu-perfil-profissional'], data.perfil)
    queryClient.invalidateQueries({ queryKey: ['profissionais'] }) // a lista do Agendar
    return formularioDoProfissional(data.perfil) // com a UF em maiúscula e o CEP com hífen, como foi gravado
  })
  const presencial = atendePresencial(form.modalidade)
  const erroForma = estado.erros.modalidade

  return (
    <form onSubmit={e => salvar(e, corpoDoProfissional(form))} noValidate>
      <div className="grid grid-cols-1 xl:grid-cols-2 xl:gap-3">
        <CampoEditavel {...campo('telefone')} rotulo="Telefone (opcional)" type="tel" inputMode="tel" autoComplete="tel" maxLength={20}
          dica="Só você vê o seu telefone."/>
        <CampoEditavel {...campo('valorSessao')} rotulo="Valor da sessão (R$)" inputMode="decimal" autoComplete="off" maxLength={12}
          dica="Vale para as próximas marcações. As consultas já marcadas continuam com o valor de antes."/>
      </div>

      <CampoEditavel {...campo('bio')} comoTexto rows={4} rotulo="Apresentação (opcional)" maxLength={LIMITE_BIO}
        dica={`Aparece para os pacientes no Agendar. Não escreva dados de pacientes. ${contadorDaBio(form.bio)}.`}/>

      <fieldset className="mb-4 min-w-0" aria-describedby={erroForma ? `${idDe('modalidade')}-erro` : undefined}>
        <legend className="block text-xs font-medium text-gray-600 mb-2">Forma de atendimento</legend>
        <div className="flex flex-wrap gap-2">
          {MODALIDADES.map((m, i) => (
            <label key={m.valor}
              className={`min-h-[44px] mouse:min-h-[36px] inline-flex items-center gap-2 px-3 py-2 text-sm border rounded-lg cursor-pointer
                ${form.modalidade === m.valor ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
              <input type="radio" name={idDe('modalidade')} value={m.valor} checked={form.modalidade === m.valor}
                id={i === 0 ? idDe('modalidade') : undefined} onChange={() => mudar('modalidade', m.valor)} className="accent-indigo-600"/>
              {m.rotulo}
            </label>
          ))}
        </div>
        {!form.modalidade && <p className="text-xs text-gray-500 mt-1 max-w-prose">Ainda não informada. Escolha para aparecer no Agendar.</p>}
        {erroForma && <p id={`${idDe('modalidade')}-erro`} className="text-xs text-red-600 mt-1">{erroForma}</p>}
        {form.modalidade === 'ONLINE' && tinhaEndereco && (
          <p className="text-xs text-amber-700 mt-1 max-w-prose">Ao salvar, o endereço do consultório é apagado.</p>
        )}
      </fieldset>

      {presencial && (
        <fieldset className="mb-2 min-w-0">
          <legend className="block text-sm font-medium text-gray-900 mb-1">Endereço do consultório</legend>
          <p className="text-xs text-gray-500 mb-3 max-w-prose">
            Bairro, cidade e UF aparecem para todos no Agendar. Rua, número, complemento e CEP, só para quem tem consulta marcada com você.
          </p>
          <div className="grid grid-cols-1 xl:grid-cols-6 xl:gap-x-3">
            {CAMPOS_DO_ENDERECO.map(c => {
              const largura = { enderecoCep: 'xl:col-span-2', enderecoRua: 'xl:col-span-4', enderecoNumero: 'xl:col-span-2',
                enderecoComplemento: 'xl:col-span-4', enderecoBairro: 'xl:col-span-3', enderecoCidade: 'xl:col-span-2', enderecoUf: 'xl:col-span-1' }[c.nome]
              if (c.nome === 'enderecoUf') {
                const { id, valor, aoMudar, erro } = campo('enderecoUf')
                return (
                  <div key={c.nome} className={`mb-4 min-w-0 ${largura}`}>
                    <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">{c.rotulo}</label>
                    <select id={id} value={valor} onChange={e => aoMudar(e.target.value)} autoComplete={c.autoComplete}
                      aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${id}-erro` : undefined}
                      className={`w-full min-h-[44px] mouse:min-h-0 px-2 py-2.5 text-sm border rounded-lg bg-gray-50 focus:bg-white focus:outline-none focus:border-indigo-500 ${erro ? 'border-red-400' : 'border-gray-200'}`}>
                      <option value="">Escolha</option>
                      {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                    </select>
                    {erro && <p id={`${id}-erro`} className="text-xs text-red-600 mt-1">{erro}</p>}
                  </div>
                )
              }
              return (
                <div key={c.nome} className={`min-w-0 ${largura}`}>
                  <CampoEditavel {...campo(c.nome)} rotulo={c.rotulo} maxLength={c.max} autoComplete={c.autoComplete} inputMode={c.inputMode}/>
                </div>
              )
            })}
          </div>
        </fieldset>
      )}

      <RodapeDoFormulario estado={estado}/>
    </form>
  )
}

// ── Painéis ──────────────────────────────────────────────────

function PainelPerfil({ usuario }) {
  const ehPaciente = usuario?.perfil === 'PACIENTE'
  const ehProfissional = usuario?.perfil === 'PROFISSIONAL'
  // O que dá para mudar não vem no login: cada perfil busca o próprio cadastro
  const cadastro = useMeuCadastro(ehPaciente)
  const perfil = useMeuPerfilProfissional(ehProfissional)
  const dados = ehPaciente ? cadastro : perfil

  const iniciais = usuario?.nome?.split(' ').slice(0,2).map(n=>n[0]).join('').toUpperCase()

  return (
    <SectionCard title="Foto e informações básicas">
      <div className="flex items-center gap-4 mb-5">
        <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-700 text-xl font-medium flex items-center justify-center flex-shrink-0">
          {iniciais}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 break-words">{usuario?.nome}</p>
          <p className="text-xs text-gray-500 mb-2">{nomeDoPerfil(usuario?.perfil)}</p>
          <BotaoEmBreve>Trocar foto</BotaoEmBreve>
        </div>
      </div>

      {/* Um campo embaixo do outro; duas colunas só a partir de 1280 px. Entre 640 e 1280 px, com o menu das
          Configurações ao lado e a letra maior, duas colunas deixavam o e-mail e o CEP cortados dentro do campo. */}
      <div className="grid grid-cols-1 xl:grid-cols-2 xl:gap-3">
        <Field label="Nome completo" value={usuario?.nome || ''} readOnly/>
        <Field label="E-mail" value={usuario?.email || ''} readOnly/>
      </div>
      <p className="text-xs text-gray-500 -mt-2 mb-5 max-w-prose">Nome e e-mail não mudam por aqui: o e-mail é o seu login.</p>

      {(ehPaciente || ehProfissional) && dados.isLoading && <p role="status" className="text-sm text-gray-500">Carregando seus dados…</p>}
      {dados.isError && <p role="alert" className="text-sm text-red-600">Não foi possível carregar seus dados. Recarregue a página para tentar de novo.</p>}
      {ehPaciente && cadastro.data && <FormularioPaciente cadastro={cadastro.data}/>}
      {ehProfissional && perfil.data && <FormularioProfissional perfil={perfil.data}/>}
    </SectionCard>
  )
}

function PainelSeguranca() {
  return (
    <>
      <SectionCard title="Alterar senha">
        <p className="text-xs text-gray-500 mb-4">A troca de senha ainda não está pronta. Sua senha continua a mesma.</p>
        <Field label="Senha atual"          type="password" disabled/>
        <Field label="Nova senha"           type="password" disabled/>
        <Field label="Confirmar nova senha" type="password" disabled/>
        <div className="flex justify-end">
          <BotaoEmBreve>Atualizar senha</BotaoEmBreve>
        </div>
      </SectionCard>

      <SectionCard title="Autenticação em dois fatores">
        <Row label="Autenticação por SMS" sub="Receba um código ao fazer login"><EmBreve/></Row>
        <Row label="App autenticador" sub="Google Authenticator ou similar"><EmBreve/></Row>
      </SectionCard>
    </>
  )
}

function PainelNotificacoes({ usuario }) {
  return (
    <>
      <SectionCard title="Lembretes de consulta">
        <Row label="3 dias antes"  sub="Lembrete por e-mail"><EmBreve/></Row>
        <Row label="1 dia antes"   sub="E-mail com botão de confirmar"><EmBreve/></Row>
        <Row label="2 horas antes" sub="SMS com endereço"><EmBreve/></Row>
      </SectionCard>
      <SectionCard title="Canais de notificação">
        <Row label="E-mail" sub={usuario?.email}><EmBreve/></Row>
        <Row label="SMS"    sub="Mensagem no celular"><EmBreve/></Row>
        <Row label="Push"   sub="Notificações no navegador"><EmBreve/></Row>
      </SectionCard>
      <SectionCard title="Outras notificações">
        <Row label="Confirmação de pagamento"><EmBreve/></Row>
        <Row label="Novidades do Agendô"><EmBreve/></Row>
      </SectionCard>
    </>
  )
}

function PainelPagamento() {
  return (
    <SectionCard title="Métodos de pagamento">
      <p className="text-sm text-gray-700">Nenhum método de pagamento cadastrado.</p>
      <p className="text-xs text-gray-500 mt-1">Pagar pelo Agendô ainda não está disponível.</p>
      <div className="mt-4">
        <BotaoEmBreve>Adicionar método de pagamento</BotaoEmBreve>
      </div>
    </SectionCard>
  )
}

function PainelPerigo() {
  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-5">
      <h3 className="text-sm font-medium text-red-700 mb-4">Zona de perigo</h3>
      <Row label="Exportar meus dados" sub="Baixar uma cópia dos seus dados">
        <BotaoEmBreve>Exportar</BotaoEmBreve>
      </Row>
      <Row label="Desativar conta" sub="Sua conta fica oculta, mas os dados são mantidos">
        <BotaoEmBreve>Desativar</BotaoEmBreve>
      </Row>
      {/* Antes, "Excluir conta" só saía da conta, depois de avisar que a exclusão era irreversível */}
      <Row label="Excluir conta" sub="Pedir a exclusão da sua conta. O prontuário continua guardado pelo prazo que a lei exige.">
        <BotaoEmBreve>Excluir conta</BotaoEmBreve>
      </Row>
    </div>
  )
}

// ── Página principal ─────────────────────────────────────────
export default function ConfiguracoesPage() {
  const { usuario } = useAuth()
  // O aviso do Início traz o paciente direto para o termo (state da navegação)
  const pedida = useLocation().state?.aba
  const menu = MENU.filter(m => !m.so || m.so === usuario?.perfil)
  const [aba, setAba] = useState(menu.some(m => m.id === pedida) ? pedida : 'perfil')

  const paineis = {
    perfil:    <PainelPerfil usuario={usuario}/>,
    prontuario: <PainelConsentimento/>,
    seguranca: <PainelSeguranca/>,
    notif:     <PainelNotificacoes usuario={usuario}/>,
    pagamento: <PainelPagamento/>,
    danger:    <PainelPerigo/>,
  }

  return (
    <DashboardLayout titulo="Configurações">
      <AvisoEmConstrucao/>

      {/* Celular (abaixo de 768 px): as seções viram uma fileira de abas no topo, que rola para o lado,
          e o conteúdo usa a largura toda. A partir de md, menu lateral como antes. */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-5">

        {/* Menu lateral */}
        <div className="md:w-48 flex-shrink-0">
          <div className="bg-white border border-gray-200 rounded-xl flex overflow-x-auto md:block md:overflow-hidden">
            {menu.map(m => (
              <button key={m.id} onClick={() => setAba(m.id)}
                className={`flex-shrink-0 whitespace-nowrap md:w-full flex items-center gap-2 md:gap-2.5 px-4 py-3 md:text-left text-sm border-b-2 md:border-b-0 md:border-l-2 transition-colors
                  ${aba === m.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium'
                    : 'border-transparent text-gray-600 hover:bg-gray-50'
                  } ${m.id === 'danger' ? 'text-red-600' : ''}`}>
                <span>{m.icon}</span>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conteúdo */}
        <div className="md:flex-1 min-w-0">
          {paineis[aba]}
        </div>

      </div>
    </DashboardLayout>
  )
}
