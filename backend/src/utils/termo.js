// backend/src/utils/termo.js
// Termo de consentimento do prontuário (22/12). RASCUNHO: não passou por revisão jurídica.
//
// O texto e a versão ficam juntos no código, e a versão aceita vai para a tabela consentimentos: assim dá
// para saber o que a pessoa leu (LGPD, art. 8º, § 2º: a prova do consentimento é de quem trata os dados).
// Mudou o texto? Suba a VERSAO e guarde o texto antigo no Git. Quem já aceitou continua valendo até revogar.
//
// finalidade e baseLegal vêm daqui, nunca do site.
// [A CONFIRMAR com o professor ou orientação jurídica]: consentimento (art. 11, I) ou tutela da saúde (art. 11, II, "f").

const TERMO = {
  versao: '0.1',
  titulo: 'Termo de consentimento do prontuário',
  paragrafos: [
    'O psicólogo registra no prontuário o que é importante para o seu atendimento, como as anotações das sessões. São dados de saúde, que a LGPD protege de forma especial.',
    'Quem lê: só o profissional que atende você. O administrador do Agendô, os outros profissionais e os outros pacientes não têm acesso.',
    'Como fica guardado: o texto é cifrado antes de ir para o banco de dados, e cada vez que o prontuário é aberto ou alterado fica registrado quem foi e quando.',
    'Por quanto tempo: até 20 anos depois do último registro, prazo de referência da Lei 13.787/2018. Nesse prazo ele não é apagado, nem a pedido.',
    'Você escolhe: pode não aceitar e continuar marcando consultas. Sem o aceite, o profissional não usa o prontuário do Agendô. Converse com ele sobre isso.',
    'Você pode revogar quando quiser, em Configurações > Prontuário. A partir daí, o profissional deixa de ler e de escrever no prontuário do Agendô. O que já foi escrito continua guardado, sem ser lido, pelo prazo acima.'
  ]
}
const FINALIDADE = 'Registro e leitura do prontuário psicológico pelo profissional que atende o paciente'
const BASE_LEGAL = 'CONSENTIMENTO'

module.exports = { TERMO, FINALIDADE, BASE_LEGAL }
