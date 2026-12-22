// Texto dos Termos de Uso e da Política de Privacidade (Dia 21, problema 5 do teste de telas).
// É um RASCUNHO: não passou por revisão jurídica e não vale para uso com dados reais.
// O que o grupo ainda precisa decidir fica marcado [A DEFINIR ...] ou [A CONFIRMAR ...], e a tela
// destaca essas marcas. Ao decidir, troque a marca pelo texto e suba a VERSAO.
// A lista de dados segue o que o sistema guarda de verdade (backend/src/prisma/schema.prisma);
// se o banco ganhar um campo novo de pessoa, ele precisa entrar aqui também.
// Cada seção: { id, titulo, blocos }. Bloco = um parágrafo (texto) ou { lista: [textos] }.

export const VERSAO = 'Versão 0.1, rascunho de dezembro de 2026'

export const AVISO_RASCUNHO =
  'Este texto ainda não passou por revisão jurídica e não vale para uso com dados reais. ' +
  'Os trechos marcados [A DEFINIR] ou [A CONFIRMAR] dependem de decisões do grupo. ' +
  'Hoje o Agendô funciona só em testes, com dados fictícios.'

export const TERMOS = {
  rota: '/termos',
  titulo: 'Termos de Uso',
  resumo: 'As regras para usar o Agendô: quem pode usar, como funcionam a conta e as consultas e o que não é permitido.',
  secoes: [
    {
      id: 'o-que-e',
      titulo: 'O que é o Agendô',
      blocos: [
        'O Agendô é um sistema de agendamento e prontuário para clínicas de psicologia. Ele é feito como Projeto Integrador do curso de Análise e Desenvolvimento de Sistemas da UNISO e, por enquanto, funciona só em testes, com dados fictícios.',
        'Quem oferece o serviço e responde por ele: [A DEFINIR: a clínica que usar o Agendô ou o grupo do projeto, nesta fase de testes].',
      ],
    },
    {
      id: 'quem-pode-usar',
      titulo: 'Quem pode usar',
      blocos: [
        {
          lista: [
            'Pacientes, para marcar e acompanhar as próprias consultas. [A DEFINIR: a idade mínima e como um paciente menor de idade usa o Agendô com o responsável legal].',
            'Profissionais de psicologia com registro ativo no Conselho Regional de Psicologia (CRP), para organizar a agenda e acompanhar os pacientes. O cadastro só aparece para os pacientes depois de conferido e aprovado.',
          ],
        },
      ],
    },
    {
      id: 'conta',
      titulo: 'Sua conta',
      blocos: [
        {
          lista: [
            'Use dados verdadeiros no cadastro.',
            'A senha é pessoal: não a compartilhe com ninguém.',
            'Se desconfiar que outra pessoa conhece a sua senha ou usou a sua conta, avise pelo contato do fim desta página.',
          ],
        },
      ],
    },
    {
      id: 'consultas',
      titulo: 'Consultas',
      blocos: [
        {
          lista: [
            'O paciente marca a consulta num horário livre da agenda do profissional.',
            'O paciente ou o profissional podem cancelar até o horário de início. Depois dele, a consulta não pode mais ser cancelada pelo Agendô, e o profissional registra se o paciente compareceu ou faltou.',
            'O valor da consulta é o que o profissional cobrava quando ela foi marcada.',
            'O pagamento ainda não é feito pelo Agendô: ele é combinado direto com o profissional.',
          ],
        },
      ],
    },
    {
      id: 'prontuario',
      titulo: 'Prontuário e sigilo',
      blocos: [
        'O prontuário psicológico é registrado pelo profissional, que segue o Código de Ética Profissional do Psicólogo e as normas do Conselho Federal de Psicologia (CFP). O sigilo é dever do profissional, e o Agendô existe para protegê-lo: só o profissional que atende o paciente lê o prontuário dele, e só com o consentimento do paciente registrado no sistema.',
        'O termo de consentimento do prontuário fica em Configurações > Prontuário, onde o paciente aceita ou revoga quando quiser. Quem não aceita continua marcando consultas.',
      ],
    },
    {
      id: 'nao-permitido',
      titulo: 'O que não é permitido',
      blocos: [
        {
          lista: [
            'Usar a conta de outra pessoa ou deixar outra pessoa usar a sua.',
            'Tentar ver, alterar ou apagar dados de outras pessoas.',
            'Cadastrar dados falsos ou de outra pessoa sem a autorização dela.',
            'Atrapalhar o funcionamento do sistema, por exemplo com pedidos automáticos em massa.',
          ],
        },
      ],
    },
    {
      id: 'disponibilidade',
      titulo: 'Disponibilidade',
      blocos: [
        'Por ser um projeto acadêmico em testes, o Agendô pode ficar fora do ar ou mudar sem aviso. Não use o sistema como o único lugar de uma informação importante.',
        '[A DEFINIR com orientação jurídica: limites de responsabilidade, lei aplicável e foro].',
      ],
    },
    {
      id: 'seus-dados',
      titulo: 'Seus dados',
      blocos: [
        'O que o Agendô guarda, para que usa e quais são os seus direitos está na Política de Privacidade, no link do fim desta página.',
      ],
    },
    {
      id: 'mudancas',
      titulo: 'Mudanças nestes termos',
      blocos: [
        'Quando estes termos mudarem, a versão e a data do topo mudam também. [A DEFINIR: como e com quanta antecedência avisar quem já tem conta].',
      ],
    },
    {
      id: 'contato',
      titulo: 'Contato',
      blocos: [
        '[A DEFINIR: nome e contato de quem responde pelo Agendô].',
      ],
    },
  ],
}

export const PRIVACIDADE = {
  rota: '/privacidade',
  titulo: 'Política de Privacidade',
  resumo: 'Que dados o Agendô guarda, para que usa, com quem compartilha, por quanto tempo guarda e como você exerce os seus direitos, pela Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).',
  secoes: [
    {
      id: 'quem-cuida',
      titulo: 'Quem cuida dos seus dados',
      blocos: [
        'Controlador, quem decide como os dados são tratados: [A DEFINIR: a clínica que usar o Agendô ou o grupo do projeto, nesta fase de testes].',
        'Encarregado pelo tratamento de dados pessoais (art. 41 da LGPD), o canal para os seus pedidos sobre os seus dados: [A DEFINIR: nome e contato].',
      ],
    },
    {
      id: 'dados',
      titulo: 'Que dados o Agendô guarda',
      blocos: [
        {
          lista: [
            'Conta: nome, e-mail, CPF, telefone e o tipo de conta (paciente, profissional ou administrador). A senha não é guardada: o Agendô guarda só um código calculado a partir dela (hash), que não permite descobrir a senha.',
            'Paciente: data de nascimento, plano de saúde e número da carteirinha, quando você informa.',
            'Profissional: número do CRP, especialidade, apresentação, valor e duração da sessão, horários e forma de atendimento (presencial, on-line ou os dois) e, para quem atende presencialmente, o endereço do consultório.',
            'Consultas: data, horário, tipo, situação (marcada, realizada, falta ou cancelada) e valor.',
            'Observações práticas da consulta, quando o profissional escreve (por exemplo, "trazer o encaminhamento"): só ele lê, e o texto é guardado cifrado.',
            'Prontuário psicológico: o que o profissional registra sobre as sessões. É dado de saúde, que a LGPD trata como dado pessoal sensível (art. 5º, II), e é guardado cifrado.',
            'Consentimento e acessos ao prontuário: a versão do termo aceito, a data e o endereço IP; e quem abriu, criou ou editou cada prontuário, quando e de qual endereço IP.',
            'No seu navegador: os dados da sessão, para você continuar conectado, e as suas preferências de tema, de tamanho da letra e de mostrar ou esconder os valores no Financeiro.',
          ],
        },
      ],
    },
    {
      id: 'finalidade',
      titulo: 'Para que os dados são usados',
      blocos: [
        {
          lista: [
            'Marcar, cancelar e organizar as consultas e mostrar a agenda ao profissional.',
            'Registrar o prontuário, que é dever do psicólogo pelas normas do CFP.',
            'Mostrar ao profissional o resumo financeiro das próprias consultas.',
            'Proteger o sistema e o sigilo: conferir quem está conectado, limitar as tentativas de login e registrar cada acesso ao prontuário.',
          ],
        },
        'O Agendô não vende dados e não os usa para publicidade.',
      ],
    },
    {
      id: 'base-legal',
      titulo: 'Base legal',
      blocos: [
        'A LGPD só permite tratar dados pessoais com uma base legal (art. 7º e, para dados de saúde, art. 11).',
        '[A CONFIRMAR com o professor ou com orientação jurídica: para o dado de saúde, o consentimento (art. 11, I) ou a tutela da saúde em procedimento feito por profissional de saúde (art. 11, II, "f"); para os dados de cadastro e da agenda, a base que se aplicar].',
      ],
    },
    {
      id: 'compartilhamento',
      titulo: 'Com quem os dados são compartilhados',
      blocos: [
        {
          lista: [
            'O profissional que atende você vê os seus dados de cadastro e das suas consultas. O prontuário, só ele lê, e só com o seu consentimento registrado.',
            'Nenhum outro paciente vê os seus dados.',
            'Do profissional, qualquer pessoa vê no Agendar o nome, o CRP, a especialidade, a apresentação, o valor da sessão, a forma de atendimento e o bairro, a cidade e a UF do consultório. A rua, o número, o complemento e o CEP aparecem só para os pacientes com consulta marcada com ele. O telefone do profissional não aparece para ninguém.',
            'O administrador do Agendô vê o nome, o e-mail, o CRP e a especialidade dos profissionais, para conferir o registro e aprovar o cadastro. Ele não vê pacientes, consultas nem prontuários.',
            'Os serviços que hospedam o Agendô guardam os dados em nome do controlador: [A DEFINIR: depende de o Agendô rodar no computador da clínica ou on-line. Se algum servidor ficar fora do Brasil, isso será informado aqui, com a garantia que a LGPD exige para a transferência internacional (art. 33)].',
            'Autoridades públicas, quando a lei ou uma ordem judicial obrigar.',
          ],
        },
      ],
    },
    {
      id: 'guarda',
      titulo: 'Por quanto tempo os dados ficam guardados',
      blocos: [
        {
          lista: [
            'Prontuário: 20 anos a partir do último registro, prazo de referência da Lei 13.787/2018 para prontuário eletrônico, adotado até a confirmação com o Conselho Regional de Psicologia. As normas do CFP pedem no mínimo 5 anos. Nesse prazo, o prontuário não é apagado, nem a pedido, porque a LGPD permite guardar dados para cumprir uma obrigação legal (art. 16).',
            'Consentimentos e acessos ao prontuário: [A DEFINIR, no mínimo o mesmo prazo do prontuário].',
            'Conta e consultas: [A DEFINIR: por exemplo, enquanto a conta existir e, depois, pelo prazo que a lei exigir].',
          ],
        },
      ],
    },
    {
      id: 'direitos',
      titulo: 'Seus direitos',
      blocos: [
        'Pelo art. 18 da LGPD, você pode pedir a qualquer momento:',
        {
          lista: [
            'a confirmação de que o Agendô trata os seus dados e o acesso a eles;',
            'a correção de dados incompletos, errados ou desatualizados;',
            'a anonimização, o bloqueio ou a eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei;',
            'a portabilidade dos dados para outro serviço;',
            'a eliminação dos dados tratados com o seu consentimento, menos os que a lei manda guardar, como o prontuário;',
            'a informação sobre com quem os seus dados foram compartilhados;',
            'a informação sobre a possibilidade de não dar o consentimento e sobre o que acontece se você não der;',
            'a revogação do consentimento (a do prontuário você mesmo faz em Configurações > Prontuário).',
          ],
        },
        'O telefone e o plano de saúde (e, para o profissional, os dados do perfil) você mesmo corrige em Configurações > Perfil. Para os outros pedidos, use o contato do encarregado, no fim desta página. Uma área "Meus dados", para fazer esses pedidos no próprio Agendô, está planejada.',
      ],
    },
    {
      id: 'seguranca',
      titulo: 'Como os dados são protegidos',
      blocos: [
        {
          lista: [
            'O conteúdo do prontuário e as observações práticas das consultas são cifrados (AES-256-GCM) antes de serem gravados, e a chave fica fora do banco de dados.',
            'Cada edição do prontuário cria uma versão nova: nada é sobrescrito, e o histórico não pode ser apagado.',
            'A senha é guardada só como hash (bcrypt).',
            'Em cada pedido, o Agendô confere quem está conectado e o tipo de conta, e limita as tentativas de login.',
            'Os registros técnicos do servidor não guardam conteúdo de prontuário, senha, token nem documentos.',
          ],
        },
      ],
    },
    {
      id: 'incidentes',
      titulo: 'Incidentes de segurança',
      blocos: [
        'Se acontecer um incidente de segurança que possa trazer risco ou dano relevante a você, o controlador comunica você e a Autoridade Nacional de Proteção de Dados (ANPD), como manda o art. 48 da LGPD.',
      ],
    },
    {
      id: 'mudancas',
      titulo: 'Mudanças nesta política',
      blocos: [
        'Quando esta política mudar, a versão e a data do topo mudam também. [A DEFINIR: como avisar quem já tem conta].',
      ],
    },
    {
      id: 'contato',
      titulo: 'Contato',
      blocos: [
        'Encarregado pelo tratamento de dados pessoais: [A DEFINIR: nome e contato].',
      ],
    },
  ],
}

// Marca do que falta decidir: [A DEFINIR ...] ou [A CONFIRMAR ...]. A tela destaca esses trechos.
export const MARCA_PENDENTE = /(\[A (?:DEFINIR|CONFIRMAR)[^\]]*\])/

// Divide um texto em pedaços, marcando os que são pendências: [{ texto, pendente }]
export function partesDoTexto(texto) {
  return texto
    .split(MARCA_PENDENTE)
    .filter(parte => parte !== '')
    .map(parte => ({ texto: parte, pendente: MARCA_PENDENTE.test(parte) }))
}
