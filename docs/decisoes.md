# Decisões do projeto

Registro das decisões de produto e de técnica: o que foi decidido, por quê e quem decidiu. A mais recente fica em cima. Uma decisão nova que muda uma antiga entra como linha nova, e a antiga continua aqui para contar a história.

| Data | Decisão | Por quê | Quem decidiu |
|---|---|---|---|
| 07/12/2026 | Enquanto a API do prontuário responder 503, a tela de Prontuários avisa que ele está em construção e esconde "+ Nova anotação". | A tela dizia "Nenhuma anotação registrada" e oferecia um botão que dava erro. As rotas novas do prontuário (conteúdo cifrado, versões e registro de acesso) ainda vão ser feitas. | P.O. (Giovanni), plano aprovado |
| 07/12/2026 | Antes do horário de início, o paciente ou o profissional da consulta podem cancelar. Depois, ninguém cancela: o profissional registra se o paciente compareceu ou faltou. Realizada, falta e cancelada são finais. | A API deixava cancelar uma sessão já realizada, o que mudava o Financeiro. Com o registro de falta, o profissional não precisa mais cancelar consultas que já passaram. | P.O. (Giovanni) |
| 07/12/2026 | A falta não entra no resumo do Financeiro por enquanto. | Cobrar ou não a falta é uma regra da clínica, que fica para a etapa do Financeiro. | P.O. (Giovanni) |
| 07/12/2026 | A Agenda do profissional é uma grade de horários, com as visões Dia, Semana e Lista. No celular ela abre em Dia; do tablet para cima, em Semana. | Pedido de um médico que testou o sistema: enxergar melhor os dias e a posição das consultas. | P.O. (Giovanni) |
| 07/12/2026 | Datas e horas das telas são calculadas no fuso de Brasília, e não no do computador. | Com o computador em outro fuso, uma consulta podia aparecer no dia ou na hora errados. | Técnica |
| 07/12/2026 | Uma situação de consulta muda numa gravação condicional (a situação esperada vai no `where` do `updateMany`). | Conferir antes e gravar depois deixaria dois pedidos simultâneos se sobreporem. | Técnica |

## Decisões em aberto

- Se a situação "Confirmada" passa a significar presença, com o pagamento acompanhado à parte.
- O que fazer quando o profissional esquece de cancelar antes do horário, por exemplo por doença.
- Cobrança de falta no Financeiro.
