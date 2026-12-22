// frontend/src/hooks/useMeuCadastro.js
// Cadastro do paciente logado (telefone e plano de saúde), usado em Configurações > Perfil
import { useQuery } from '@tanstack/react-query'
import { pacienteService } from '../services/api'

// ligado: só busca quando quem está logado é paciente (o profissional não tem esse cadastro)
export function useMeuCadastro(ligado) {
  return useQuery({
    queryKey: ['meu-cadastro'],
    queryFn: async () => {
      const { data } = await pacienteService.meuCadastro()
      return data.paciente
    },
    enabled: !!ligado
  })
}
