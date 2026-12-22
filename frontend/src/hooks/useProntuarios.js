// Prontuário (22/12). O texto clínico não fica guardado na memória do site: gcTime 0 descarta ao fechar o
// paciente, e abrir de novo pede ao servidor, que registra cada leitura.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { prontuarioService } from '../services/api'

const SEM_GUARDAR = { gcTime: 0, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false }
// 403 e 503 são respostas, e não falha passageira: não adianta pedir de novo (e cada pedido é registrado)
const tentar = (falhas, erro) => !erro?.response && falhas < 1

export function useProntuarios(pacienteId) {
  return useQuery({
    queryKey: ['prontuarios', pacienteId],
    queryFn: async () => (await prontuarioService.listarPorPaciente(pacienteId)).data.prontuarios,
    enabled: !!pacienteId, retry: tentar, ...SEM_GUARDAR
  })
}

export function useVersoes(id) {
  return useQuery({
    queryKey: ['prontuario-versoes', id],
    queryFn: async () => (await prontuarioService.versoes(id)).data.versoes,
    retry: tentar, ...SEM_GUARDAR
  })
}

// Com id, edita (cria uma versão nova); sem id, cria
export function useSalvarProntuario(pacienteId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dados }) => (id ? prontuarioService.atualizar(id, dados) : prontuarioService.criar(dados)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['prontuarios', pacienteId] })
  })
}
