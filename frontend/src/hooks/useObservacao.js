// Observações práticas de uma consulta (Dia 31): só o profissional dela lê e escreve.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { agendamentoService } from '../services/api'

const chave = id => ['observacao', id]

// gcTime 0: o texto sai da memória do navegador quando a janela fecha.
// Sem atualizar sozinho ao voltar para a aba: a janela tem um campo aberto, com o texto da pessoa.
export function useObservacao(id) {
  return useQuery({
    queryKey: chave(id),
    queryFn: async () => (await agendamentoService.lerObservacao(id)).data.observacao,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  })
}

export function useSalvarObservacao(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async texto => (await agendamentoService.salvarObservacao(id, texto)).data.observacao,
    onSuccess: observacao => queryClient.setQueryData(chave(id), observacao)
  })
}
