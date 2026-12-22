// Os três tipos de conta: o nome na tela e a página inicial de cada um
const PERFIS = {
  PACIENTE:     { nome: 'Paciente',      inicio: '/paciente' },
  PROFISSIONAL: { nome: 'Profissional',  inicio: '/profissional' },
  ADMIN:        { nome: 'Administrador', inicio: '/admin' },
}

export const nomeDoPerfil = perfil => PERFIS[perfil]?.nome || ''
export const inicioDoPerfil = perfil => PERFIS[perfil]?.inicio || '/'
