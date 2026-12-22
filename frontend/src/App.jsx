
  import React from 'react'
  import DocumentosCfpPage from './pages/profissional/DocumentosCfpPage'
  import DsmPage from './pages/profissional/DsmPage'
  import CodigoEticaPage from './pages/profissional/CodigoEticaPage'
  import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
  import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
  import { AuthProvider, useAuth } from './context/AuthContext'
  import { TemaProvider } from './context/TemaContext'
  import { TamanhoLetraProvider } from './context/TamanhoLetraContext'
  import TemaSwitch from './components/TemaSwitch'
  import TamanhoLetraControle from './components/TamanhoLetraControle'

  import LandingPage        from './pages/LandingPage'
  import LoginPage          from './pages/auth/LoginPage'
  import CadastroPage       from './pages/auth/CadastroPage'
  import RecuperarSenhaPage from './pages/auth/RecuperarSenhaPage'

  import PacienteDashboard from './pages/paciente/DashboardPage'
  import PacienteConsultas from './pages/paciente/ConsultasPage'
  import PacienteAgendar   from './pages/paciente/AgendarPage'
  import PacienteHistorico from './pages/paciente/HistoricoPage'

  import ProfissionalDashboard  from './pages/profissional/DashboardPage'
  import ProfissionalAgenda     from './pages/profissional/AgendaPage'
  import ProfissionalHorarios   from './pages/profissional/HorariosPage'
  import ProfissionalPacientes  from './pages/profissional/PacientesPage'
  import ProfissionalProntuario from './pages/profissional/ProntuariosPage'
  import ProfissionalFinanceiro from './pages/profissional/FinanceiroPage'
  import MaterialApoioPage      from './pages/profissional/MaterialApoioPage'

  import ConfiguracoesPage from './pages/ConfiguracoesPage'
  import NotFoundPage      from './pages/NotFoundPage'
  import AdminProfissionaisPage from './pages/admin/ProfissionaisPage'
  import { inicioDoPerfil } from './utils/perfis'

  // Aba Testes da página inicial: comparações visuais (só prints) para o grupo ver pelo link do site
  import TestesPage           from './pages/testes/TestesPage'
  import TesteFundoPastelPage from './pages/testes/TesteFundoPastelPage'

  // Termos de Uso e Política de Privacidade (rascunho), abertos pelo Cadastro e pelo rodapé da página inicial
  import TermosPage      from './pages/legal/TermosPage'
  import PrivacidadePage from './pages/legal/PrivacidadePage'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 1000 * 60 * 5 } }
})

function RotaProtegida({ children, perfil }) {
  const { usuario, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Carregando...</div>
  if (!usuario) return <Navigate to="/login" replace />
  if (perfil && usuario.perfil !== perfil) return <Navigate to="/" replace />
  return children
}
function RotaPublica({ children }) {
  const { usuario, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Carregando...</div>
  if (usuario) {
    return <Navigate to={inicioDoPerfil(usuario.perfil)} replace />
  }
  return children
}

// Telas sem cabeçalho próprio (entrar, cadastro, recuperar senha, página não encontrada):
// o tamanho da letra e o tema ficam no canto de cima. As outras têm os botões no próprio topo.
function AjustesNasTelasDeEntrada() {
  const { pathname } = useLocation()
  const temTopoProprio = pathname === '/' || pathname.startsWith('/paciente') ||
    pathname.startsWith('/profissional') || pathname.startsWith('/admin') || pathname.startsWith('/configuracoes') ||
    pathname.startsWith('/testes') // a aba Testes tem o cabeçalho da página inicial, com o tema
  if (temTopoProprio) return null
  // No celular e em telas de toque (até 640 px, ou qualquer largura sem mouse), os botões têm 44 × 44 px, o mínimo confortável para o dedo. Para caberem
  // em 320 px com letra 125%, o tema vira um botão só (claro/escuro), como na página inicial. Tudo cabe na
  // faixa vazia do topo dessas telas (py-16), porque as duas medidas crescem juntas com a letra (rem).
  // A partir de 640 px com mouse (mouse:, no tailwind.config.js), fica como antes.
  return (
    <div className="absolute top-3 right-3 z-10">
      <div className="flex items-center gap-2 mouse:hidden">
        <TamanhoLetraControle toque />
        <TemaSwitch compacto toque />
      </div>
      <div className="hidden mouse:flex items-center gap-2">
        <TamanhoLetraControle />
        <TemaSwitch />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <TemaProvider>
    <TamanhoLetraProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AjustesNasTelasDeEntrada />
          <Routes>

            <Route path="/" element={<LandingPage />} />
            <Route path="/login"          element={<RotaPublica><LoginPage /></RotaPublica>} />
            <Route path="/cadastro"       element={<RotaPublica><CadastroPage /></RotaPublica>} />
            <Route path="/recuperar-senha" element={<RecuperarSenhaPage />} />

            {/* Sem login e sem RotaPublica: quem já entrou também pode ver os testes */}
            <Route path="/testes" element={<TestesPage />} />
            <Route path="/testes/fundo-pastel" element={<TesteFundoPastelPage />} />

            {/* Também sem login e sem RotaPublica: quem já tem conta precisa poder reler os textos */}
            <Route path="/termos"      element={<TermosPage />} />
            <Route path="/privacidade" element={<PrivacidadePage />} />

            <Route path="/paciente" element={<RotaProtegida perfil="PACIENTE"><PacienteDashboard /></RotaProtegida>} />
            <Route path="/paciente/consultas" element={<RotaProtegida perfil="PACIENTE"><PacienteConsultas /></RotaProtegida>} />
            <Route path="/paciente/agendar"   element={<RotaProtegida perfil="PACIENTE"><PacienteAgendar /></RotaProtegida>} />
            <Route path="/paciente/historico" element={<RotaProtegida perfil="PACIENTE"><PacienteHistorico /></RotaProtegida>} />

            <Route path="/profissional" element={<RotaProtegida perfil="PROFISSIONAL"><ProfissionalDashboard /></RotaProtegida>} />
            <Route path="/profissional/codigo-etica" element={<RotaProtegida perfil="PROFISSIONAL"><CodigoEticaPage /></RotaProtegida>} />
            <Route path="/profissional/agenda"      element={<RotaProtegida perfil="PROFISSIONAL"><ProfissionalAgenda /></RotaProtegida>} />
            <Route path="/profissional/horarios"    element={<RotaProtegida perfil="PROFISSIONAL"><ProfissionalHorarios /></RotaProtegida>} />
            <Route path="/profissional/pacientes"   element={<RotaProtegida perfil="PROFISSIONAL"><ProfissionalPacientes /></RotaProtegida>} />
            <Route path="/profissional/prontuarios/:pacienteId?" element={<RotaProtegida perfil="PROFISSIONAL"><ProfissionalProntuario /></RotaProtegida>} />
            <Route path="/profissional/financeiro"  element={<RotaProtegida perfil="PROFISSIONAL"><ProfissionalFinanceiro /></RotaProtegida>} />
            <Route path="/profissional/material-de-apoio" element={<RotaProtegida perfil="PROFISSIONAL"><MaterialApoioPage /></RotaProtegida>} />
            <Route path="/profissional/dsm5" element={<RotaProtegida perfil="PROFISSIONAL"><DsmPage /></RotaProtegida>} />
            <Route path="/profissional/documentos-cfp" element={<RotaProtegida perfil="PROFISSIONAL"><DocumentosCfpPage /></RotaProtegida>} />

            {/* Administrador: só o cadastro dos profissionais (22/12) */}
            <Route path="/admin" element={<RotaProtegida perfil="ADMIN"><AdminProfissionaisPage /></RotaProtegida>} />

            <Route path="/configuracoes" element={<RotaProtegida><ConfiguracoesPage /></RotaProtegida>} />

            <Route path="*" element={<NotFoundPage />} />

          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
    </TamanhoLetraProvider>
    </TemaProvider>
  )
}   