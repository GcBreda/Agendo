# Histórico de mudanças

Mudanças do Agendô por semana, da mais recente para a mais antiga. Cada semana separa o que foi adicionado, alterado e corrigido, e o que mexe em segurança ou no banco de dados. O relatório completo de cada semana fica em [`docs/semanas`](docs/semanas), com imagens, explicações e o roteiro para testar.

## Dia 31: janela de detalhe da consulta (22 de dezembro de 2026)

Branch `feat/dia-31-janela-da-consulta`, a partir da `feat/backup-cifrado`. Só o site muda; fecha a etapa 4.

### Adicionado

- Em Minhas consultas e na Lista da Agenda, tocar no nome abre o resumo: situação, tipo, dia, horário, duração, local e valor.
- Observações práticas na janela da Agenda, só para o profissional da consulta, com o aviso "Não escreva nada clínico aqui: use o Prontuário".

### Alterado

- A janela da Agenda não fecha mais com um toque fora, e pergunta antes de sair com observações por salvar.
- Contraste maior na etiqueta "Cancelada", no botão "Cancelar" e nos textos cinza de Minhas consultas.

## Backup cifrado (22 de dezembro de 2026)

Branch `feat/backup-cifrado`, a partir da `feat/prontuario-cifrado`. Guia: [`docs/backup.md`](docs/backup.md).

### Adicionado

- `npm run backup`: copia o banco, cifra com uma chave própria, relê para conferir e guarda 30 cópias diárias e 12 mensais.
- `npm run backup:testar`: restaura num banco provisório e confere linhas, gatilhos e a chave do prontuário.
- `npm run backup:restaurar`: restaura num banco novo.

## Correções do diagnóstico e prontuário (22 de dezembro de 2026)

Branches `correcoes/diagnostico-22-12` e `feat/prontuario-cifrado`, a partir da `etapa-4/ajustes-dos-usuarios`. Relatório: [`docs/semanas/2026-12-22.md`](docs/semanas/2026-12-22.md).

### Adicionado

- Prontuário: escrever, editar com histórico de versões e ler, só com vínculo e consentimento, com registro de cada acesso (`4c9f457`, `8b5fb2a`).
- Termo do prontuário, que o paciente lê, aceita e revoga em Configurações (`4c9f457`, `8b5fb2a`).
- Confirmar consulta, pelo profissional (`4c9f457`, `8b5fb2a`).
- Perfil de administrador, que aprova o cadastro dos profissionais (`484c2b2`).

### Corrigido

- Senha errada mostra "Credenciais inválidas."; servidor fora do ar não parece mais agenda vazia; sessão vencida leva ao login (`59cba9b`).
- Recuperar senha diz que ainda não está disponível, em vez de fingir que mudou a senha (`59cba9b`).

### Segurança

- Um CRP digitado no Cadastro não aparece mais para os pacientes sem aprovação (`484c2b2`).
- A lista de consultas não manda mais ao profissional a data de nascimento, a carteirinha e as observações do paciente (`484c2b2`).

### Banco de dados

- `20261222150000_perfil_admin`, `20261222150500_aprovacao_do_profissional` e `20261222160000_vinculo_unico`. Veja [`docs/migrations.md`](docs/migrations.md).

## Etapa 4: Dias 22 a 30 (17 a 19 de dezembro de 2026)

Branch `etapa-4/ajustes-dos-usuarios`, criada a partir da `semana/2026-12-07` depois do Dia 21, com pull request próprio (ainda não enviado). Os Dias 22 a 25 mudam só o site; os Dias 26 a 30 mexem também no servidor e no banco, com duas migrations novas.

Relatório completo: [`docs/semanas/2026-12-18.md`](docs/semanas/2026-12-18.md).

### Adicionado

- Configurações > Perfil salvando de verdade: telefone e plano de saúde do paciente; telefone, valor da sessão, apresentação, forma de atendimento e endereço do consultório do profissional. "Alterações salvas." só depois que o servidor confirma, e o erro aparece ao lado do campo (`b4ad78a`).
- Rotas `GET` e `PATCH /api/profissionais/me` e `PATCH /api/pacientes/me`, do próprio usuário, só com os campos validados (`1f18cd5`, `3098ebe`).
- Onde é a consulta, em Minhas consultas e no Início do paciente: o endereço com "Abrir no Waze" e "Abrir no Google Maps", ou "On-line" (`f8e6865`).
- No Agendar, o cartão de cada profissional mostra a forma de atendimento, o bairro e a cidade, e a apresentação embaixo (`f8e6865`).
- Observações práticas da consulta, só do profissional e cifradas: rotas `GET` e `PUT /api/agendamentos/:id/observacoes`; a tela vem no Dia 31 (`a9de325`).
- Testes: perfil do profissional e do paciente (autorização, campos a mais ignorados, validação), lista exata de campos nas consultas e na lista pública, links dos mapas, observações cifradas, e 7 testes no PostgreSQL de verdade (`1f18cd5`, `3098ebe`, `b4ad78a`, `f8e6865`, `a9de325`).

- Item "Material de apoio" no menu do profissional, com o Código de Ética, o DSM-5 e os Documentos CFP em cartões. Cada um ganhou o "← Material de apoio" (`42320de`).
- Cartão "Próxima consulta" na Visão geral, com o dia e a hora de Brasília, o paciente, o tipo e a duração (`82e55cc`).
- Botão "Esconder valores" no Financeiro: os valores em reais viram "R$ •••", e o navegador lembra a escolha (`1d5b0b3`).
- Botão "Planilha de <ano>" no Financeiro: um .csv para o contador, com os 12 meses e o total, que o Excel em português abre direto (`935e3b2`).
- Testes: links externos só para sites oficiais, o menu com o Material de apoio, as datas e horas de Brasília, a escolha de esconder os valores e a planilha (`42320de`, `82e55cc`, `1d5b0b3`, `935e3b2`).

### Alterado

- O menu do profissional caiu de 9 para 7 itens (`42320de`).
- O botão do DSM-5 leva à página oficial do DSM-5-TR, na American Psychiatric Association, e não mais a um PDF do manual guardado num site de terceiros (`42320de`).
- Na Visão geral, a Agenda de hoje e as Próximas consultas mostram a hora de Brasília, e não a do computador (`82e55cc`).
- Nas consultas, do profissional vão só o id e o nome (`select` no lugar do `include`), e, para o paciente, também onde é a consulta; o endereço completo só nas consultas em aberto (`3098ebe`, `f8e6865`).
- Lista pública de profissionais: forma de atendimento, bairro, cidade e UF; nunca a rua, o número, o CEP ou o telefone (`3098ebe`).
- `GET /api/pacientes/me` exige perfil de paciente e devolve só o que a tela usa (`3098ebe`).
- Marcar consulta ignora o campo `observacoes` (`a9de325`).
- Política de Privacidade: dados do perfil do profissional, o que é público, a correção pelo Perfil e as observações cifradas (`b4ad78a`, `a9de325`).

### Corrigido

- O botão do Código de Ética levava a um PDF do CFP que trocou de endereço. Agora leva à página do CFP com o código atualizado. O topo dizia "Aprovado em 27 de agosto de 2005", data em que a resolução passou a valer (`42320de`).
- Passos do Agendar em 320 px: a classe `max-[359.98px]:sr-only` nunca era gerada (o Tailwind não gera `max-*` com a variante `mouse:`), e a página passava 7 px da tela. A regra foi para o `index.css` (`c699b72`).
- Configurações em 768 e 1024 px com a letra em 125%: o e-mail e o CEP ficavam cortados dentro do campo. As duas colunas começam em 1280 px (`12ddb6d`).

### Segurança

- Perfil: o id sai da sessão (`/me`), nunca do pedido; campos que não são do perfil são ignorados (atribuição em massa); o telefone e o resto gravam numa transação (`1f18cd5`, `3098ebe`).
- Observações: AES-256-GCM com AAD ligado à consulta, sem texto aberto no banco nem no log; sem a chave, 503 (`a9de325`).
- Endereço do consultório: em público, só até o bairro; a rua e o número só para quem tem consulta em aberto (LGPD, art. 6º, III) (`3098ebe`, `f8e6865`).

### Banco de dados

- `20261219140000_perfil_do_profissional`: tipo `ModalidadeAtendimento` e 8 colunas opcionais em `profissionais`. Só acrescenta (`1f18cd5`).
- `20261219160000_observacoes_cifradas`: tabela `observacoes_consulta`, cifrada, e a coluna `agendamentos.observacoes`, de texto aberto, fora. **Apaga o que houver nessa coluna** (`a9de325`).

## Semana de 11 a 17 de dezembro de 2026

Mesma branch `semana/2026-12-07`, no [pull request #3](https://github.com/GcBreda/Agendo/pull/3). Ainda não está na `main`. Telas nos Dias 9 a 14, e segurança e LGPD nos Dias 16 a 21. O banco de dados não mudou: nenhuma migration nova.

Relatório completo: [`docs/semanas/2026-12-14.md`](docs/semanas/2026-12-14.md).

### Adicionado

- Aba Testes na página inicial, com o teste de fundo pastel: 20 telas em 9 cores, no computador e no celular, para o grupo comparar pelo site de demonstração (`d1e7c43`).
- Páginas `/termos` e `/privacidade`, sem login, com os Termos de Uso e a Política de Privacidade em rascunho (versão 0.1). O que o grupo ainda não decidiu aparece marcado `[A DEFINIR]` e destacado (`eeef02e`).
- Guia [`docs/migrations.md`](docs/migrations.md): como criar e aplicar migrations, como mudar a lista de situações e o que fazer se uma falhar (`e2a6e26`).
- Testes de guarda novos em `frontend/src/acessibilidade.test.js`, um para cada correção abaixo (`991019c`, `8b3f552`, `feb5707`, `3a5249f`, `b011f43`, `e53e7e9`, `dcce148`, `bcda299`, `f7b0d7c`, `1f19854`, `2bcb597`, `c2a92f0`, `5e9e1cf`).

### Alterado

- No celular, a escolha de tema vai para o menu lateral, junto do tamanho da letra. No topo do painel ficam só o menu, o título e a ajuda (`feb5707`).
- Nas telas de entrada (Entrar, Cadastro, Recuperar senha), no celular, o tema vira um botão só, claro ou escuro, como na página inicial (`3a5249f`).
- Em telas largas, o conteúdo do painel tem no máximo 72rem (1152 px) e fica centralizado. Em 1366 px nada muda (`bcda299`).
- No Financeiro, abaixo de cerca de 366 px, os cartões ficam em 1 coluna (`dcce148`).
- Em tela de toque, de qualquer largura (celular deitado, tablet), botões e links têm 44 px, e o tamanho da letra e o tema ficam no menu lateral. O tamanho de computador só volta a partir de 640 px com mouse: a variante `mouse:` do Tailwind toma o lugar do `sm:` nessas medidas (`5e9e1cf`).
- `npm run db:migrate` só cria a migration; `npm run db:migrate:aplicar` aplica depois de o arquivo ser lido (`e2a6e26`).
- Em Pacientes, a busca é só pelo nome, e a linha de e-mail, que vinha sempre vazia, saiu, também da janela e dos Prontuários (`621253e`).

### Corrigido

- Links e botões pequenos para o dedo: no celular, passam a ter 44 px de altura no Login, no Início, em Minhas consultas, na Visão geral, no Código de Ética, nos Documentos CFP, no menu lateral, no topo do painel, no canto das telas de entrada, no Agendar e no Histórico (`991019c`, `feb5707`, `3a5249f`, `b011f43`, `e53e7e9`).
- Campos com letra de 12 ou 14 px faziam o iPhone dar zoom ao tocar. Agora têm pelo menos 16 px no celular e em telas de toque (`8b3f552`).
- O título do topo aparecia cortado no celular ("Agendar con..."). Agora quebra em até 2 linhas (`feb5707`).
- O que passava da tela em 320 px ou no celular deitado: os passos do Agendar, a janela "Detalhes da sessão", a lista de pacientes dos Prontuários, o valor do ano no Financeiro, as caixas do código no Recuperar senha e o topo da página inicial (`b011f43`, `e53e7e9`, `dcce148`).
- Linhas com até 252 letras em 1920 px no Código de Ética, no DSM-5 e nos Documentos CFP. Agora os textos de leitura têm cerca de 65 letras de largura (`bcda299`).
- Nomes longos cortados com "..." nas listas. Agora aparecem inteiros (`f7b0d7c`).
- As seções que abrem e fecham não diziam ao leitor de tela se estavam abertas (`1f19854`).
- Achados da conferência de 15/12: a prévia dos artigos do Código de Ética passava da caixa em 320 px, e os textos da aba Testes chegavam a 110 letras por linha (`2bcb597`, `c2a92f0`).
- Botões e links de 32 a 42 px no celular, fora da lista do problema 4, em Meus horários, Financeiro, Pacientes, Configurações, Cadastro, Recuperar senha, página inicial, DSM-5, Prontuários e no guia "Como usar": agora 44 px. O "X" de limpar a busca do DSM-5 tinha 11 × 24 px também no computador (`5e9e1cf`).
- Na Agenda, Compareceu, Faltou e Cancelar não perdem mais o foco do teclado enquanto o pedido vai ao servidor (`9c59b7b`).
- No Cadastro, "Termos de Uso" e "Política de Privacidade" não abriam nada (`href="#"`). Agora abrem as páginas numa aba nova, sem perder o formulário, com 44 px no celular. No rodapé da página inicial, Privacidade, Termos e Contato viraram links (`eeef02e`).
- As instruções para quando a migration da trava falha estavam erradas (cancelar pela tela não funciona). As certas estão em `docs/migrations.md`. Os scripts `db:migrate`, `db:generate` e `db:studio` não achavam o schema (`e2a6e26`).

### Segurança

- Pedidos com o e-mail numa lista, ou com `false` ou `0` nos campos opcionais (telefone, plano de saúde, data de nascimento, observações), recebem 422. Antes, no login, no recuperar senha, no cadastro e ao marcar consulta, davam erro 500 ou eram gravados calados. Campo opcional em branco (`""` ou `null`) continua aceito e é gravado como `null`. Item 1 da revisão do PR #3 (`6e7da08`).
- Bibliotecas do backend sem alertas de segurança: `npm audit fix`, Express 4.22.3, saída do `nodemailer` e do `uuid` (o token de renovação usa o `crypto.randomUUID()` do Node) e `overrides` para o `semver` e o `uuid` que vêm dentro do `bullmq` (`4c91505`).
- A lista pública de profissionais manda só os campos públicos, sem o e-mail. A rota `GET /api/profissionais/:id` saiu, e o paciente não recebe mais o e-mail do profissional na lista de consultas (`621253e`).
- Ao marcar consulta, o profissional é lido depois da trava. Ao mudar a situação, o horário vai na própria gravação, e a gravação exige o id (`ac162ae`).
- Todo log do servidor passa por um ponto só, que recusa o que não é texto. Um teste barra `console.` fora dele (`e9a303a`).

## Semana de 1 a 8 de dezembro de 2026

Branch `semana/2026-12-07`, a partir da `teste/implementacoes`, no [pull request #3](https://github.com/GcBreda/Agendo/pull/3). Ainda não está na `main`.

Relatório completo: [`docs/semanas/2026-12-07.md`](docs/semanas/2026-12-07.md).

### Adicionado

- Agenda do profissional em grade de horários, com as visões Dia, Semana e Lista, a linha da hora atual e o tempo fora do expediente em cinza (`f466424`).
- Registro de presença: depois do horário da consulta, o profissional marca Compareceu ou Faltou (`fb31ca9`, `8d9a1ef`).
- Situação "Faltou", com contagem de faltas em Pacientes e filtro Faltas no Histórico do paciente (`8d9a1ef`).
- Rota `PATCH /api/agendamentos/:id/falta`, só para o profissional da consulta (`fb31ca9`).
- Testes automáticos no frontend (`npm test`), também no CI (`f053ae5`).
- Depois do horário, a consulta sem presença registrada aparece em destaque: ponto âmbar e "Registrar presença" na Agenda, contagem e link na Visão geral (`9728813`).
- Teste da marcação dupla no PostgreSQL de verdade, com 12 pedidos ao mesmo tempo (`5e67bbf`).
- Componente `BotaoFechar`, o ✕ das janelas com o nome "Fechar" para o leitor de tela e 44 × 44 px (`a196155`).
- Teste de guarda de acessibilidade no frontend: toda ação fica num botão ou num link, e o ✕ das janelas precisa de nome (`152208d`, `a196155`).

### Alterado

- O cancelamento só vale antes do horário de início, para o paciente e para o profissional (`fb31ca9`).
- Nomes e cores das situações ficam num lugar só, `frontend/src/utils/situacao.js` (`8d9a1ef`).
- Prontuários e a lista de pacientes contam só as sessões realizadas (`57f7cb7`).
- A Visão geral do profissional conta "hoje" pelo dia de Brasília, igual à Agenda (`ef94586`).
- Configurações mostram os dados reais só para leitura, e o que ainda não grava aparece desligado, marcado "Em breve". O plano de saúde aparece só para o paciente (`89b2f4f`).
- O servidor não aceita mais `pagamentoId` vindo do site: toda consulta nasce Pendente até existir pagamento de verdade (`c07035f`).
- Marcar consulta não espera a fila de lembretes: com o Redis desligado, a resposta chega na hora (`d49da33`).

### Corrigido

- Saudação "Bom dia, Dra.!" a qualquer hora: agora segue a hora de Brasília e usa o primeiro nome (`ef94586`).
- "Próxima consulta em 3 dias" para depois de amanhã: agora conta dias do calendário (`ef94586`).
- Preço "R$ 160.00": agora "R$ 180,00" (`ef94586`).
- Datas com "De" maiúsculo (`ef94586`).
- A tela de sucesso do agendamento não promete mais e-mail nem lembretes, que ainda são simulados (`ef94586`).
- Prontuários com a API em 503: em vez de "Nenhuma anotação registrada" e de um botão que dava erro, a tela avisa que o prontuário está em construção (`57f7cb7`).
- Configurações diziam "Salvo com sucesso!" e "Senha atualizada!" sem gravar, e "Excluir conta" só saía da conta (`89b2f4f`).
- O Agendar oferecia horários de hoje que já tinham passado (`90cd774`).
- "Próximas consultas", na Visão geral, mostrava as mais distantes em vez das mais próximas (`f8714c9`).
- Os filtros do Histórico e um botão das Configurações passavam da tela em 320 px (`5b29a04`).
- Com o Redis desligado, marcar consulta gravava e não respondia (`d49da33`).
- No Agendar, o Tab não chegava nos cartões de profissional, e sem mouse não dava para marcar consulta. Agora os cartões são botões, o foco acompanha os passos, e a marcação funciona só com o teclado e com leitor de tela (`152208d`).
- Com "Horário já ocupado.", o foco do teclado se perdia ao confirmar. Agora continua no botão Confirmar (`152208d`).
- No celular, os horários do Agendar ficaram com 44 px de altura (`152208d`).
- O ✕ das janelas do Histórico, de Pacientes e de Prontuários tinha 15 × 28 px, e o leitor de tela falava só "botão". Agora as janelas usam o `BotaoFechar`, e o "X" da busca do DSM-5 se chama "Limpar a busca" (`a196155`).

### Segurança

- A API não deixa mais cancelar uma consulta realizada, com falta ou já cancelada. Antes, um paciente conseguia tirar uma sessão realizada do Financeiro do profissional (`fb31ca9`).
- A situação da consulta muda numa gravação condicional. Com dois pedidos ao mesmo tempo, o segundo não apaga o primeiro (`fb31ca9`).
- O id da consulta na URL precisa ser um UUID (`fb31ca9`).
- Logout e refresh só aceitam o token como texto. Antes, sem login, um objeto no lugar do token apagava as sessões de todos os usuários (`05235e1`).
- O log do servidor não guarda mais dados pessoais: erros do Prisma e JSON quebrado entram só com tipo e código; recuperar senha e o lembrete não escrevem e-mail nem código. Um teste barra log novo com esses dados (`896357e`).
- Entradas com o tipo errado (objeto, lista ou número) recebem 422 em vez de erro 500, e a resposta não repete o valor enviado. O cadastro de profissional exige CRP e especialidade (`c07035f`).
- Um horário aceita uma só consulta em aberto: o servidor trava o profissional enquanto confere e grava, e um índice do banco recusa a segunda (`5e67bbf`).

### Banco de dados

- Migration `20261207150000_situacao_faltou`: acrescenta FALTOU a `StatusAgendamento` e não muda nenhuma consulta existente (`fb31ca9`).
- Migration `20261209003000_trava_marcacao_dupla`: índice único `agendamentos_horario_em_aberto_key`, uma só consulta pendente ou confirmada por horário de cada profissional (`5e67bbf`). O Prisma 5 não descreve esse índice no `schema.prisma`: numa migration nova, apague um `DROP INDEX` dele se aparecer.
- Depois de baixar a branch, rode `npx prisma migrate deploy` e `npx prisma generate`, também no banco de teste, como explica o relatório.

## Antes de dezembro de 2026

O histórico anterior está nos commits (`git log`) e nos documentos de [`docs`](docs/README.md). Um deles é o roteiro de testes da `teste/implementacoes`, de 23/11/2026, com as mudanças feitas depois da apresentação na Unimed.
