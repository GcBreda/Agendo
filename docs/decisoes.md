# Decisões do projeto

Registro das decisões de produto e de técnica: o que foi decidido, por quê e quem decidiu. A mais recente fica em cima. Uma decisão nova que muda uma antiga entra como linha nova, e a antiga continua aqui para contar a história.

| Data | Decisão | Por quê | Quem decidiu |
|---|---|---|---|
| 15/12/2026 | Nas listas, o nome de uma pessoa aparece inteiro, quebrando a linha, e nunca é cortado com "...". Na grade da Agenda, onde o bloco tem a altura da consulta, o nome fica numa linha e aparece inteiro na janela da consulta e na visão Lista. | Pacientes com nomes parecidos podiam ser confundidos. Na grade, com o nome em 2 linhas, o horário ficava por cima do nome. | Técnica, Dia 13 do plano |
| 15/12/2026 | Em telas largas, o conteúdo do painel tem no máximo 72rem (1152 px), centralizado, e os textos de leitura têm cerca de 65 letras de largura (`max-w-prose`). | Em 1920 px havia linhas com até 252 letras. O confortável é de 60 a 90. | Técnica, Dia 13 do plano |
| 15/12/2026 | No celular, o topo do painel tem só o menu, o título e a ajuda, com 44 px. O tema e o tamanho da letra ficam no menu lateral, e o título quebra em até 2 linhas. | O título aparecia cortado em 5 telas em 320 px e em 14 das 15 com a letra em 125%. | Técnica, Dia 11 do plano |
| 14/12/2026 | Campos com pelo menos 16 px no celular e em telas de toque, garantidos por uma regra do `index.css`, sem `maximum-scale=1`. | O iPhone dá zoom sozinho em campo com letra menor que 16 px. O `maximum-scale=1` impediria, no Android, o zoom com os dedos, que ajuda quem enxerga pouco. | Técnica, Dia 10 do plano |
| 11/12/2026 | Aba Testes na página inicial, pública, para comparações visuais. A primeira é o teste de fundo pastel. | O grupo opina pelo link do site de demonstração, sem precisar do GitHub. | P.O. (Giovanni) |
| 11/12/2026 | No celular (abaixo de 640 px), link e botão têm pelo menos 44 px de altura. A partir de 640 px, voltam ao tamanho de antes. | Alvos de 15 a 32 px eram difíceis de acertar com o dedo. | Técnica, Dia 9 do plano |
| 08/12/2026 | Toda ação das telas fica num botão ou num link, nunca num `<div>` com clique. O ✕ das janelas usa o componente `BotaoFechar`, com o nome "Fechar" e 44 × 44 px. Um teste de guarda (`frontend/src/acessibilidade.test.js`) confere as duas regras. | No Agendar, os cartões de profissional eram `<div>` com clique, e sem mouse não dava para marcar consulta. O ✕ das janelas não tinha nome para o leitor de tela e era pequeno para o dedo. | Técnica, Dia 8 do plano |
| 08/12/2026 | Duas travas contra marcação dupla: o servidor confere e grava a consulta numa transação que trava o profissional, e um índice único do banco aceita uma só consulta pendente ou confirmada por horário de cada profissional. | No teste, 6 pedidos ao mesmo tempo marcaram 3 consultas no mesmo horário. Com as duas travas, uma segura mesmo se a outra falhar. | P.O. (Giovanni), escolheu "os dois" |
| 08/12/2026 | O servidor não aceita `pagamentoId` vindo do site. Até existir pagamento de verdade, toda consulta nasce Pendente. | Qualquer id enviado pelo site deixava a consulta "Confirmada". O pagamento ainda é simulado. | P.O. (Giovanni), plano de segurança aprovado |
| 08/12/2026 | O log do servidor guarda o tipo e o código de cada erro e identifica pessoas pelo id, nunca por e-mail, CPF, senha, token ou código. | A mensagem dos erros do Prisma repetia o e-mail, o CPF e o hash da senha do pedido; o lembrete escrevia o e-mail do paciente. | Técnica, plano de segurança aprovado |
| 08/12/2026 | Depois do horário, a consulta sem presença registrada aparece em destaque na Agenda (ponto âmbar e "Registrar presença") e na Visão geral. | Pedido do P.O.: o profissional precisa ver que falta confirmar se o paciente compareceu. | P.O. (Giovanni) |
| 08/12/2026 | Nas Configurações, o que ainda não grava fica desligado e marcado "Em breve", e o perfil é só para leitura. O plano de saúde aparece só para o paciente. | A tela dizia "Salvo com sucesso!" sem salvar nada; não há rota no servidor para perfil, senha, lembretes nem pagamento. | P.O. (Giovanni), plano do Dia 7 aprovado |
| 07/12/2026 | Enquanto a API do prontuário responder 503, a tela de Prontuários avisa que ele está em construção e esconde "+ Nova anotação". | A tela dizia "Nenhuma anotação registrada" e oferecia um botão que dava erro. As rotas novas do prontuário (conteúdo cifrado, versões e registro de acesso) ainda vão ser feitas. | P.O. (Giovanni), plano aprovado |
| 07/12/2026 | Antes do horário de início, o paciente ou o profissional da consulta podem cancelar. Depois, ninguém cancela: o profissional registra se o paciente compareceu ou faltou. Realizada, falta e cancelada são finais. | A API deixava cancelar uma sessão já realizada, o que mudava o Financeiro. Com o registro de falta, o profissional não precisa mais cancelar consultas que já passaram. | P.O. (Giovanni) |
| 07/12/2026 | A falta não entra no resumo do Financeiro por enquanto. | Cobrar ou não a falta é uma regra da clínica, que fica para a etapa do Financeiro. | P.O. (Giovanni) |
| 07/12/2026 | A Agenda do profissional é uma grade de horários, com as visões Dia, Semana e Lista. No celular ela abre em Dia; do tablet para cima, em Semana. | Pedido de um médico que testou o sistema: enxergar melhor os dias e a posição das consultas. | P.O. (Giovanni) |
| 07/12/2026 | Datas e horas das telas são calculadas no fuso de Brasília, e não no do computador. | Com o computador em outro fuso, uma consulta podia aparecer no dia ou na hora errados. | Técnica |
| 07/12/2026 | Uma situação de consulta muda numa gravação condicional (a situação esperada vai no `where` do `updateMany`). | Conferir antes e gravar depois deixaria dois pedidos simultâneos se sobreporem. | Técnica |

## Decisões em aberto

- A cor do fundo do tema claro: o teste de fundo pastel está na aba Testes da página inicial.
- Se a situação "Confirmada" passa a significar presença, com o pagamento acompanhado à parte.
- O que fazer quando o profissional esquece de cancelar antes do horário, por exemplo por doença.
- Cobrança de falta no Financeiro.
- Se a verificação em duas etapas continua nas Configurações como "Em breve", já que está fora do escopo por enquanto.
