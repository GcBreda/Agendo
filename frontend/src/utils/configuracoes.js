// Regras da tela Configurações, fora do componente para poderem ser testadas com node --test.

// Nome do perfil para mostrar embaixo do nome da pessoa
export function nomeDoPerfil(perfil) {
  if (perfil === 'PACIENTE') return 'Paciente'
  if (perfil === 'PROFISSIONAL') return 'Profissional'
  return ''
}

// Quais dados aparecem em Configurações > Perfil.
// - Nome e e-mail vêm do login e valem para os dois perfis.
// - Telefone e plano de saúde vêm de GET /api/pacientes/me (doCadastro: true).
//   Plano de saúde é só de paciente. O profissional ainda não tem uma rota que
//   devolva o telefone dele, então o campo fica de fora até ela existir:
//   mostrar "Não informado" seria mentir para quem cadastrou um telefone.
export function camposDoPerfil(perfil) {
  const campos = [
    { nome: 'nome',  rotulo: 'Nome completo' },
    { nome: 'email', rotulo: 'E-mail' },
  ]
  if (perfil === 'PACIENTE') {
    campos.push(
      { nome: 'telefone',   rotulo: 'Telefone',       doCadastro: true },
      { nome: 'planoSaude', rotulo: 'Plano de saúde', doCadastro: true },
    )
  }
  return campos
}

// Junta o que o login guardou (nome, e-mail) com o cadastro do paciente (telefone, plano)
export function dadosDoPerfil(usuario, cadastro) {
  return {
    nome:       usuario?.nome || '',
    email:      usuario?.email || '',
    telefone:   cadastro?.usuario?.telefone || '',
    planoSaude: cadastro?.planoSaude || '',
  }
}

// Campo vazio aparece como "Não informado", e não como um exemplo que parece dado de verdade
export function mostrarValor(valor) {
  const texto = typeof valor === 'string' ? valor.trim() : ''
  return texto || 'Não informado'
}
