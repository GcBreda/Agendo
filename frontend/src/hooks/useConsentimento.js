// Consentimento do prontuário, do paciente logado (22/12): { valido, ultimo, termo }
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { pacienteService } from '../services/api'

const CHAVE = ['consentimento']

export function useConsentimento() {
  return useQuery({ queryKey: CHAVE, queryFn: async () => (await pacienteService.consentimento()).data })
}

// decisao: { aceitar: true, versao } ou { aceitar: false }
export function useDecidirConsentimento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ aceitar, versao }) =>
      (await (aceitar ? pacienteService.aceitarConsentimento(versao) : pacienteService.revogarConsentimento())).data,
    onSuccess: data => queryClient.setQueryData(CHAVE, data),
    onError: () => queryClient.invalidateQueries({ queryKey: CHAVE }), // o termo pode ter mudado
  })
}
