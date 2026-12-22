// frontend/src/hooks/useAgendamentos.js
// Custom hooks para agendamentos usando React Query
import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { agendamentoService } from '../services/api'

// ── Lista todos os agendamentos do usuário logado ────────────
export function useAgendamentos() {
  return useQuery({
    queryKey: ['agendamentos'],
    queryFn:  async () => {
      const { data } = await agendamentoService.listar()
      return data.agendamentos
    }
  })
}

// ── Horários disponíveis para um profissional em uma data ────
export function useHorariosDisponiveis(profissionalId, data) {
  return useQuery({
    queryKey: ['horarios', profissionalId, data],
    queryFn:  async () => {
      const { data: res } = await agendamentoService.disponiveis({ profissionalId, data })
      return res.horarios
    },
    enabled: !!profissionalId && !!data // só busca quando ambos estiverem preenchidos
  })
}

// ── Cria um novo agendamento ─────────────────────────────────
export function useCriarAgendamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (dados) => agendamentoService.criar(dados),
    onSuccess: () => {
      // Invalida o cache para forçar re-fetch
      queryClient.invalidateQueries({ queryKey: ['agendamentos'] })
      queryClient.invalidateQueries({ queryKey: ['horarios'] })
    }
  })
}

// ── Cancela um agendamento (antes do horário) ────────────────
// onSettled: atualiza a lista mesmo quando o servidor recusa. Se a consulta mudou
// em outra tela (por exemplo, já foi registrada), a lista passa a mostrar como ela está.
export function useCancelarAgendamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id) => agendamentoService.cancelar(id),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['agendamentos'] })
      queryClient.invalidateQueries({ queryKey: ['resumo-financeiro'] }) // cancelada entra no resumo
    }
  })
}

// ── Confirmar uma consulta pendente (profissional, antes do horário) ──
export function useConfirmarAgendamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id) => agendamentoService.confirmar(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['agendamentos'] })
  })
}

// ── Paciente compareceu: marca como realizada (profissional, depois do horário) ──
export function useRealizarAgendamento() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id) => agendamentoService.realizar(id),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['agendamentos'] })
      queryClient.invalidateQueries({ queryKey: ['resumo-financeiro'] }) // realizada soma no resumo
    }
  })
}

// ── Paciente faltou (profissional, depois do horário) ────────
// A falta não entra no resumo financeiro: ele soma só as realizadas e conta as canceladas.
export function useRegistrarFalta() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id) => agendamentoService.registrarFalta(id),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['agendamentos'] })
    }
  })
}
