// frontend/src/context/AuthContext.jsx
import React from 'react'
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api'
import { limparSessao, guardarSessao, aoEncerrarSessao } from '../utils/sessao'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario]   = useState(null)
  const [loading, setLoading]   = useState(true)
  // Os dados guardados em memória (cache do React Query) são de quem estava logado.
  // Limpamos ao entrar, ao se cadastrar e ao sair, para uma conta nunca ver dados de outra.
  const queryClient = useQueryClient()

  // Por que a pessoa saiu sem pedir: o login mostra "Sua sessão terminou"
  const [sessaoTerminou, setSessaoTerminou] = useState(false)

  // Lê o usuário do localStorage ao iniciar
  useEffect(() => {
    try {
      const salvo = localStorage.getItem('agendo_usuario')
      const token = localStorage.getItem('agendo_access_token')
      if (salvo && token) setUsuario(JSON.parse(salvo))
      else limparSessao(localStorage)
    } catch {
      limparSessao(localStorage)
    } finally {
      setLoading(false)
    }
  }, [])

  // A sessão acabou no meio do uso (o api.js avisa): sem usuário, a RotaProtegida leva ao login.
  // Antes, a tela continuava aberta com a lista vazia, como se não houvesse consultas (22/12).
  useEffect(() => aoEncerrarSessao(() => {
    queryClient.clear()
    setSessaoTerminou(true)
    setUsuario(null)
  }), [queryClient])

  // Outra aba saiu da conta ou entrou com outra: esta aba acompanha, sem mostrar dados da conta de antes
  useEffect(() => {
    const aoMudar = evento => {
      if (evento.key !== 'agendo_usuario' || evento.newValue === evento.oldValue) return
      queryClient.clear()
      try { setUsuario(evento.newValue ? JSON.parse(evento.newValue) : null) } catch { setUsuario(null) }
    }
    window.addEventListener('storage', aoMudar)
    return () => window.removeEventListener('storage', aoMudar)
  }, [queryClient])

  const abrirSessao = useCallback(data => {
    queryClient.clear()
    guardarSessao(localStorage, data)
    setSessaoTerminou(false)
    setUsuario(data.usuario)
    return data.usuario
  }, [queryClient])

  const login = useCallback(async (email, senha) =>
    abrirSessao((await api.post('/auth/login', { email, senha })).data), [abrirSessao])

  const cadastro = useCallback(async (dados) =>
    abrirSessao((await api.post('/auth/cadastro', dados)).data), [abrirSessao])

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('agendo_refresh_token')
    try { await api.post('/auth/logout', { refreshToken }) } catch (_) {}
    limparSessao(localStorage)
    queryClient.clear()
    setSessaoTerminou(false)
    setUsuario(null)
  }, [queryClient])

  const isPaciente     = usuario?.perfil === 'PACIENTE'
  const isProfissional = usuario?.perfil === 'PROFISSIONAL'

  return (
    <AuthContext.Provider value={{ usuario, loading, sessaoTerminou, login, cadastro, logout, isPaciente, isProfissional }}>
      {children}
    </AuthContext.Provider>
  )
}

// Hook para usar o contexto em qualquer componente
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}
