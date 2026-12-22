// frontend/src/services/api.js
// Instância Axios configurada com interceptors de autenticação

import axios from 'axios'
import { deveRenovar, sessaoAcabou, limparSessao, guardarSessao, avisarSessaoEncerrada } from '../utils/sessao'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
  headers: { 'Content-Type': 'application/json' }
})

// ── Interceptor de REQUEST: injeta o access token ────────────
api.interceptors.request.use(config => {
  const token = localStorage.getItem('agendo_access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ── Interceptor de RESPONSE: renova a sessão quando o token de acesso vence ──
// O token de renovação vale uma vez só. Dois pedidos renovando juntos (na mesma aba ou em abas
// diferentes) fariam o segundo ser recusado, e a pessoa sairia da conta. Por isso a trava: um por vez
// (navigator.locks vale para todas as abas), e quem esperou aproveita o token que o outro já trouxe.
let fila = Promise.resolve()
function umPorVez(funcao) {
  if (globalThis.navigator?.locks) return navigator.locks.request('agendo_renovar_sessao', funcao)
  const vez = fila.then(funcao, funcao) // navegador sem locks: um por vez só nesta aba
  fila = vez.catch(() => {})
  return vez
}

function renovarSessao(tokenRecusado) {
  return umPorVez(async () => {
    const atual = localStorage.getItem('agendo_access_token')
    if (atual && `Bearer ${atual}` !== tokenRecusado) return atual // outro pedido já renovou
    const refreshToken = localStorage.getItem('agendo_refresh_token')
    // axios, e não api: este pedido não passa pelos interceptors
    const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken })
    guardarSessao(localStorage, data)
    return data.accessToken
  })
}

api.interceptors.response.use(
  response => response,
  async error => {
    if (!deveRenovar(error)) return Promise.reject(error)
    const pedido = error.config
    pedido._retry = true
    let token
    try {
      token = await renovarSessao(pedido.headers.Authorization)
    } catch (erroDaRenovacao) {
      if (sessaoAcabou(erroDaRenovacao)) {
        limparSessao(localStorage)
        avisarSessaoEncerrada() // o AuthContext leva ao login
      }
      return Promise.reject(erroDaRenovacao)
    }
    pedido.headers.Authorization = `Bearer ${token}`
    return api(pedido)
  }
)

// ── Serviços específicos ─────────────────────────────────────
export const authService = {
  login:      (dados) => api.post('/auth/login', dados),
  cadastro:   (dados) => api.post('/auth/cadastro', dados),
  logout:     (refreshToken) => api.post('/auth/logout', { refreshToken })
  // recuperar saiu em 22/12: a tela não simula mais a recuperação de senha
}

export const agendamentoService = {
  listar:               ()       => api.get('/agendamentos'),
  disponiveis:          (params) => api.get('/agendamentos/disponiveis', { params }),
  criar:                (dados)  => api.post('/agendamentos', dados),
  confirmar:            (id)     => api.patch(`/agendamentos/${id}/confirmar`),
  cancelar:             (id)     => api.patch(`/agendamentos/${id}/cancelar`),
  realizar:             (id)     => api.patch(`/agendamentos/${id}/realizar`),
  registrarFalta:       (id)     => api.patch(`/agendamentos/${id}/falta`),
  // Observações práticas, só do profissional da consulta; texto em branco apaga
  lerObservacao:        (id)        => api.get(`/agendamentos/${id}/observacoes`),
  salvarObservacao:     (id, texto) => api.put(`/agendamentos/${id}/observacoes`, { texto })
}

export const prontuarioService = {
  listarPorPaciente: (pacienteId) => api.get(`/prontuarios/paciente/${pacienteId}`),
  criar:             (dados)      => api.post('/prontuarios', dados),
  atualizar:         (id, dados)  => api.put(`/prontuarios/${id}`, dados),
  versoes:           (id)         => api.get(`/prontuarios/${id}/versoes`)
}

export const profissionalService = {
  listar:       (filtros) => api.get('/profissionais', { params: filtros }),
  // buscarPorId saiu no Dia 18, com a rota GET /profissionais/:id: nenhuma tela usava
  // "Meus horários" do profissional logado (o servidor sabe quem é pelo token)
  meusHorarios:       ()      => api.get('/profissionais/me/horarios'),
  salvarMeusHorarios: (dados) => api.put('/profissionais/me/horarios', dados),
  // Perfil do profissional logado (Dia 27): telefone, valor, apresentação, forma de atendimento e endereço
  meuPerfil:          ()      => api.get('/profissionais/me'),
  salvarMeuPerfil:    (dados) => api.patch('/profissionais/me', dados)
}

export const pacienteService = {
  // Cadastro do paciente logado: telefone e plano de saúde (o servidor sabe quem é pelo token)
  meuCadastro:       ()      => api.get('/pacientes/me'),
  salvarMeuCadastro: (dados) => api.patch('/pacientes/me', dados),
  // Termo do prontuário: ler, aceitar a versão lida e revogar
  consentimento:        ()       => api.get('/pacientes/me/consentimento'),
  aceitarConsentimento: (versao) => api.post('/pacientes/me/consentimento', { versaoTermo: versao }),
  revogarConsentimento: ()       => api.post('/pacientes/me/consentimento/revogar')
}

export const adminService = {
  // Só para o administrador: conferir o CRP e aprovar ou recusar o cadastro
  profissionais: ()             => api.get('/admin/profissionais'),
  avaliar:       (id, situacao) => api.patch(`/admin/profissionais/${id}`, { situacao })
}

export const financeiroService = {
  // Totais de cada mês do ano, do profissional logado (sem dado de paciente)
  resumo: (ano) => api.get('/financeiro/resumo', { params: { ano } })
}
