// frontend/src/hooks/useMeuPerfil.js
// Perfil do profissional logado (Dia 28): telefone, valor da sessão, apresentação, forma de
// atendimento e endereço do consultório, usado em Configurações > Perfil.
import { useQuery } from '@tanstack/react-query'
import { profissionalService } from '../services/api'

// ligado: só busca quando quem está logado é profissional
export function useMeuPerfilProfissional(ligado) {
  return useQuery({
    queryKey: ['meu-perfil-profissional'],
    queryFn: async () => {
      const { data } = await profissionalService.meuPerfil()
      return data.perfil
    },
    enabled: !!ligado
  })
}
