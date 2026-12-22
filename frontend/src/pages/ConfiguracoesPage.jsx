import React, { useId, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import DashboardLayout from '../components/layout/DashboardLayout'
import { useMeuCadastro } from '../hooks/useMeuCadastro'
import { camposDoPerfil, dadosDoPerfil, mostrarValor, nomeDoPerfil } from '../utils/configuracoes'

const MENU = [
  { id: 'perfil',     label: 'Perfil',         icon: '👤' },
  { id: 'seguranca',  label: 'Segurança',       icon: '🔒' },
  { id: 'notif',      label: 'Notificações',    icon: '🔔' },
  { id: 'pagamento',  label: 'Pagamento',       icon: '💳' },
  { id: 'danger',     label: 'Zona de perigo',  icon: '⚠️' },
]

// Nada desta página grava no servidor ainda: não há rota para salvar perfil, senha,
// lembretes nem pagamento. Antes, os botões mostravam "Salvo com sucesso!" sem salvar.
// Agora, o que não funciona aparece desligado e marcado "Em breve".

function AvisoEmConstrucao() {
  return (
    // Sem margem embaixo: o <main> do DashboardLayout já separa os blocos com gap-4
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <p className="text-sm font-medium text-amber-800">Esta página ainda está em construção</p>
      <p className="text-xs text-amber-700 mt-0.5 max-w-prose">
        Por enquanto, ela só mostra seus dados. O que aparece como “Em breve” ainda não funciona e não muda nada na sua conta.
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
        className={`w-full px-3 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-500
          ${travado ? 'bg-gray-100 text-gray-700' : 'bg-gray-50 focus:bg-white'} ${disabled ? 'cursor-not-allowed' : ''}`}/>
    </div>
  )
}

// ── Painéis ──────────────────────────────────────────────────

function PainelPerfil({ usuario }) {
  const ehPaciente = usuario?.perfil === 'PACIENTE'
  // Telefone e plano de saúde não vêm no login: o paciente busca o próprio cadastro
  const { data: cadastro, isLoading, isError } = useMeuCadastro(ehPaciente)
  const dados = dadosDoPerfil(usuario, cadastro)

  function valorDe(campo) {
    if (campo.doCadastro && isLoading) return 'Carregando…'
    if (campo.doCadastro && isError)   return 'Não foi possível carregar'
    return mostrarValor(dados[campo.nome])
  }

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

      {/* Celular: um campo embaixo do outro. A partir de 640 px, duas colunas. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-3">
        {camposDoPerfil(usuario?.perfil).map(campo => (
          <Field key={campo.nome} label={campo.rotulo} value={valorDe(campo)} readOnly/>
        ))}
      </div>

      <div className="flex justify-end mt-2">
        <BotaoEmBreve>Salvar alterações</BotaoEmBreve>
      </div>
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
  const [aba, setAba] = useState('perfil')

  const paineis = {
    perfil:    <PainelPerfil usuario={usuario}/>,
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
            {MENU.map(m => (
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
