# Histórico de mudanças

Mudanças do Agendô por semana, da mais recente para a mais antiga. Cada semana separa o que foi adicionado, alterado e corrigido, e o que mexe em segurança ou no banco de dados. O relatório completo de cada semana fica em [`docs/semanas`](docs/semanas), com imagens, explicações e o roteiro para testar.

## Semana de 1 a 8 de dezembro de 2026

Branch `semana/2026-12-07`, a partir da `teste/implementacoes`, no [pull request #3](https://github.com/GcBreda/Agendo/pull/3). Ainda não está na `main`.

Relatório completo: [`docs/semanas/2026-12-07.md`](docs/semanas/2026-12-07.md).

### Adicionado

- Agenda do profissional em grade de horários, com as visões Dia, Semana e Lista, a linha da hora atual e o tempo fora do expediente em cinza (`f466424`).
- Registro de presença: depois do horário da consulta, o profissional marca Compareceu ou Faltou (`fb31ca9`, `8d9a1ef`).
- Situação "Faltou", com contagem de faltas em Pacientes e filtro Faltas no Histórico do paciente (`8d9a1ef`).
- Rota `PATCH /api/agendamentos/:id/falta`, só para o profissional da consulta (`fb31ca9`).
- Testes automáticos no frontend (`npm test`), também no CI (`f053ae5`).

### Alterado

- O cancelamento só vale antes do horário de início, para o paciente e para o profissional (`fb31ca9`).
- Nomes e cores das situações ficam num lugar só, `frontend/src/utils/situacao.js` (`8d9a1ef`).
- Prontuários e a lista de pacientes contam só as sessões realizadas (`57f7cb7`).
- A Visão geral do profissional conta "hoje" pelo dia de Brasília, igual à Agenda (`ef94586`).

### Corrigido

- Saudação "Bom dia, Dra.!" a qualquer hora: agora segue a hora de Brasília e usa o primeiro nome (`ef94586`).
- "Próxima consulta em 3 dias" para depois de amanhã: agora conta dias do calendário (`ef94586`).
- Preço "R$ 160.00": agora "R$ 180,00" (`ef94586`).
- Datas com "De" maiúsculo (`ef94586`).
- A tela de sucesso do agendamento não promete mais e-mail nem lembretes, que ainda são simulados (`ef94586`).
- Prontuários com a API em 503: em vez de "Nenhuma anotação registrada" e de um botão que dava erro, a tela avisa que o prontuário está em construção (`57f7cb7`).

### Segurança

- A API não deixa mais cancelar uma consulta realizada, com falta ou já cancelada. Antes, um paciente conseguia tirar uma sessão realizada do Financeiro do profissional (`fb31ca9`).
- A situação da consulta muda numa gravação condicional. Com dois pedidos ao mesmo tempo, o segundo não apaga o primeiro (`fb31ca9`).
- O id da consulta na URL precisa ser um UUID (`fb31ca9`).

### Banco de dados

- Migration `20261207150000_situacao_faltou`: acrescenta FALTOU a `StatusAgendamento` e não muda nenhuma consulta existente (`fb31ca9`). Depois de baixar a branch, rode `npx prisma migrate deploy` e `npx prisma generate`, como explica o relatório.

## Antes de dezembro de 2026

O histórico anterior está nos commits (`git log`) e nos documentos de [`docs`](docs/README.md). Um deles é o roteiro de testes da `teste/implementacoes`, de 23/11/2026, com as mudanças feitas depois da apresentação na Unimed.
