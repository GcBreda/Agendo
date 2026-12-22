<div align="center">

<img src="docs/img/logo.svg" width="72" height="72" alt="">

# Agendô

**Agendamento e prontuário digital para clínicas de psicologia, com o sigilo do atendimento tratado como requisito desde o banco de dados.**

[![CI](https://github.com/GcBreda/Agendo/actions/workflows/ci.yml/badge.svg)](https://github.com/GcBreda/Agendo/actions/workflows/ci.yml)
![Status](https://img.shields.io/badge/status-em%20desenvolvimento-f59e0b)
![Node.js](https://img.shields.io/badge/Node.js-22.9%2B-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18-087ea4?logo=react&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)

[Sobre](#sobre) · [Telas](#telas) · [Funcionalidades](#funcionalidades) · [Segurança](#segurança-e-privacidade) · [Arquitetura](#arquitetura) · [Como rodar](#como-rodar-localmente) · [Roteiro](#roteiro) · [Documentação](#documentação) · [Equipe](#equipe) · [Licença](#licença)

<br>

<img src="docs/img/destaque.png" alt="Agenda do profissional em grade de horários: a semana no computador e o dia no celular, com as consultas na altura do horário" width="100%">

</div>

> [!IMPORTANT]
> Projeto acadêmico em desenvolvimento. Use somente dados fictícios: o sistema ainda não está pronto para guardar informações reais de pacientes.

## Sobre

O Agendô é o Projeto Integrador de um grupo de alunos do curso de Análise e Desenvolvimento de Sistemas da Universidade de Sorocaba (UNISO). A plataforma reúne a agenda da clínica e o prontuário do atendimento psicológico:

- **o paciente** escolhe o profissional, o dia e o horário, e acompanha as próprias consultas;
- **o psicólogo** organiza a semana, acompanha os pacientes e registra o atendimento.

O prontuário psicológico é dado de saúde, que a Lei Geral de Proteção de Dados classifica como dado pessoal sensível (LGPD, art. 5º, II). Por isso, sigilo, registro de acesso e consentimento são regras do próprio banco de dados, e não apenas cuidados de tela.

## Telas

Todas as telas abaixo usam dados fictícios.

| Paciente: escolha de data e horário | Profissional: lista de pacientes |
|---|---|
| <img src="docs/img/agendar.png" alt="Passo de escolha de data e horário no agendamento de consulta"> | <img src="docs/img/pacientes.png" alt="Lista de pacientes com sessões, próxima consulta e status"> |
| **Profissional: registro de presença depois do horário** | **Paciente: histórico com realizadas, faltas e canceladas** |
| <img src="docs/img/presenca.png" alt="Janela da consulta perguntando se o paciente compareceu, com os botões Compareceu e Faltou"> | <img src="docs/img/historico.png" alt="Histórico do paciente com totais de sessões, realizadas, faltas e canceladas, e a lista por mês"> |

No celular, o menu lateral vira uma gaveta e a agenda abre na visão Dia, com a faixa dos dias da semana:

<img src="docs/img/celular.png" alt="Três telas no celular: agenda do dia em grade de horários, menu aberto e escolha de horário no agendamento" width="100%">

## Funcionalidades

| Para o paciente | Situação |
|---|---|
| Cadastro e login | Pronto |
| Agendamento: profissional (com a forma de atendimento e o bairro do consultório), data, horário e tipo de sessão | Pronto |
| Minhas consultas, com onde é a consulta (endereço com Waze e Google Maps, ou on-line), cancelamento antes do horário e histórico com filtros | Pronto |
| Perfil: telefone e plano de saúde, salvos nas Configurações | Pronto |
| Lembretes 3 dias, 1 dia e 2 horas antes da consulta | Parcial: a fila agenda os lembretes, mas o envio de e-mail ainda é simulado |
| Recuperação de senha | Simulado: nenhum código é gerado nem enviado ainda |
| Pagamento online | Planejado |

| Para o profissional | Situação |
|---|---|
| Visão geral do dia, com a próxima consulta em destaque, e agenda em grade de horários (Dia, Semana e Lista) | Pronto |
| Registro de presença depois do horário (compareceu ou faltou), com destaque para as consultas que esperam o registro | Pronto |
| Pacientes: busca, filtros, histórico de sessões e contagem de faltas | Pronto |
| Prontuário cifrado e versionado | Pronto para teste com dados fictícios, com vínculo, termo de consentimento (rascunho) e registro de cada acesso |
| Financeiro por mês e ano, com PDF, planilha para o contador e o botão de esconder os valores | Parcial: soma o valor das sessões realizadas; os pagamentos ainda não são registrados |
| Material de apoio: Código de Ética, DSM-5 e documentos do CFP, com links para os sites oficiais | Pronto |
| Perfil: telefone, valor da sessão, apresentação, forma de atendimento e endereço do consultório | Pronto |
| Observações práticas da consulta, só do profissional e cifradas | Parcial: a rota está pronta; a tela vem no Dia 31 |
| Configurações | Parcial: o Perfil salva; senha, notificações e pagamento aparecem como "Em breve" |

## Segurança e privacidade

O prontuário funciona com dados fictícios. O termo de consentimento e a base legal ainda precisam de revisão jurídica antes de qualquer dado real.

- **Prontuário cifrado.** O conteúdo clínico é guardado cifrado com AES-256-GCM. A chave fica fora do código, do banco e do Git, e cada gravação usa um vetor de inicialização novo. Os dados autenticados adicionais (AAD) prendem cada bloco ao seu prontuário e à sua versão: um conteúdo copiado para outro registro não pode ser decifrado.
- **Histórico que não se apaga.** Cada edição do prontuário vira uma versão nova, e a anterior continua guardada.
- **Regras garantidas pelo PostgreSQL.** Gatilhos (*triggers*) recusam alterar ou apagar o histórico do prontuário, as anotações pessoais e o log de acesso. No consentimento, a única alteração aceita é registrar a revogação, uma única vez. O número da versão do prontuário só avança de um em um.
- **Log de acesso.** Uma tabela própria guarda cada leitura, criação, edição ou tentativa negada, e só aceita inserção.
- **Observações cifradas.** As observações práticas de cada consulta, que só o profissional da consulta lê, são guardadas com a mesma cifra do prontuário, presas à consulta pelo AAD.
- **Endereço do consultório.** Em público, só o bairro, a cidade e a UF; a rua e o número só para quem tem consulta marcada com o profissional.
- **Consentimento e vínculo.** O consentimento do paciente guarda a versão do termo, a base legal e a revogação. O vínculo nasce quando o profissional confirma a consulta ou registra a presença. Sem os dois, o prontuário não abre.

No restante do sistema:

- **Autenticação.** Senhas com bcrypt, token de acesso de 15 minutos e token de renovação de 7 dias, validação de entrada com express-validator, limite de requisições e CORS com lista de origens permitidas. Cada campo é conferido como texto antes de chegar ao banco: dado no formato errado recebe 422, e a resposta não repete o valor enviado.
- **Consultas.** Só se cancela antes do horário de início, e só o profissional da consulta registra a presença depois dele. A situação muda numa gravação condicional, para dois pedidos ao mesmo tempo não se sobreporem.
- **Um horário, uma consulta.** O servidor trava o profissional enquanto confere a agenda e grava, e um índice do banco recusa uma segunda consulta em aberto no mesmo horário.
- **Log sem dados pessoais.** O log do servidor guarda o tipo e o código de cada erro, sem e-mail, CPF, senha ou token. Todo log passa por um ponto só, que aceita só texto, e um teste barra código novo que tente escrever esses dados.
- **Testes do que protege o dado.** Testes automatizados cobrem a cifragem, os gatilhos do banco, as regras de quem pode mudar cada consulta e a marcação dupla, no banco de verdade. Uma trava impede que os testes de banco rodem em qualquer banco cujo nome não termine em `_test`.

O que ainda falta está registrado em [Limites conhecidos](docs/banco.md#6-limites-conhecidos) e no [roteiro](#roteiro). Para relatar uma vulnerabilidade, veja a [política de segurança](SECURITY.md).

## Arquitetura

```mermaid
flowchart LR
  subgraph Navegador
    F["Frontend<br/>React 18 · Vite · Tailwind CSS"]
  end
  subgraph API["API · Node.js + Express"]
    R["Rotas, autenticação<br/>e validação"]
    C["Cifragem do prontuário<br/>AES-256-GCM"]
    W["Worker de lembretes"]
  end
  F -- "JSON + JWT" --> R
  R --> C
  R -- Prisma --> P[("PostgreSQL<br/>tabelas e gatilhos")]
  C -- Prisma --> P
  R -- BullMQ --> Q[("Redis<br/>fila de lembretes")]
  Q --> W
  W -- Prisma --> P
```

O modelo de dados tem 15 tabelas. O diagrama entidade-relacionamento, o dicionário de dados e as regras de integridade estão em [`docs/banco.md`](docs/banco.md).

| Camada | Tecnologias |
|---|---|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, TanStack Query 5, Axios |
| Backend | Node.js, Express 4, express-validator, express-rate-limit, jsonwebtoken, bcryptjs |
| Dados | PostgreSQL, Prisma 5, gatilhos em PL/pgSQL |
| Fila | Redis, BullMQ |
| Testes | `node:test`, o executor de testes nativo do Node.js |

## Como rodar localmente

**Pré-requisitos:** Node.js 22.9 ou mais recente, PostgreSQL 16 ou mais recente e Redis em `localhost:6379` (no Windows, o [Memurai](https://www.memurai.com/) é compatível). Os comandos abaixo funcionam no PowerShell e no terminal do Linux ou do macOS.

**1. Clone o repositório e crie os dois bancos**

```bash
git clone https://github.com/GcBreda/Agendo.git
cd Agendo
psql -U postgres -c "CREATE DATABASE agendo_db;"
psql -U postgres -c "CREATE DATABASE agendo_test;"
```

Se preferir, crie os bancos `agendo_db` e `agendo_test` pelo pgAdmin.

**2. Configure o backend**

```bash
cd backend
npm install
cp .env.example .env
```

Abra o `backend/.env` e preencha:

- `DATABASE_URL` com o seu usuário e a sua senha do PostgreSQL, apontando para `agendo_db`;
- `JWT_SECRET` e `JWT_REFRESH_SECRET` com dois valores longos e diferentes. Para gerar cada um:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Depois, gere a chave do prontuário. O script grava a chave direto no `.env`, sem exibi-la:

```bash
node scripts/gerar-chave-prontuario.js
```

> [!WARNING]
> Guarde uma cópia da `PRONTUARIO_KEY` em um gerenciador de senhas. Sem ela, os prontuários cifrados não podem ser lidos.

**3. Crie as tabelas, gere o cliente do banco e carregue os dados de exemplo**

```bash
npx prisma migrate deploy --schema src/prisma/schema.prisma
npx prisma generate --schema src/prisma/schema.prisma
npm run db:seed
npm run dev
```

A API sobe em `http://localhost:3001`. Confira em `http://localhost:3001/api/health`.

Para criar uma migration nova, use `npm run db:migrate`, que só cria o arquivo, leia o `migration.sql` e aplique com `npm run db:migrate:aplicar`. O porquê está em [`docs/migrations.md`](docs/migrations.md).

**4. Rode o frontend** em outro terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Abra `http://localhost:5173` e entre com uma das contas fictícias criadas pelo seed:

| Perfil | E-mail | Senha |
|---|---|---|
| Profissional | `ana.melo@agendo.app` | `senha123` |
| Paciente | `fernanda@agendo.app` | `senha123` |
| Administrador (só no seed local) | `admin@agendo.app` | `senha123` |

Para apresentar sem instalar nada, há uma versão online com dados fictícios: veja [Demonstração online](docs/demo-online.md).

### Testes

Os testes do banco usam o `agendo_test` e recusam rodar em qualquer banco cujo nome não termine em `_test`. Crie o arquivo `backend/.env.test` com uma única linha:

```ini
DATABASE_URL="postgresql://SEU_USUARIO:SUA_SENHA@localhost:5432/agendo_test"
```

Depois, dentro de `backend`, aplique as migrations no banco de teste e rode os testes. O Redis precisa estar ligado.

```bash
node --env-file=.env.test node_modules/prisma/build/index.js migrate deploy --schema src/prisma/schema.prisma
npm test
```

No frontend, os testes cobrem as funções de `src/utils` e não precisam de banco. Um teste de guarda (`src/acessibilidade.test.js`) também lê o código das telas e barra os erros que o teste de telas de 07/12 achou:

- toda ação fica num botão ou num link, e o ✕ das janelas tem nome;
- no celular e em tela de toque, links e botões têm 44 px de altura e os campos, letra de 16 px;
- janelas têm altura máxima, e nada passa da tela em 320 px;
- em tela larga, o conteúdo tem no máximo 72rem e os textos de leitura, cerca de 65 letras de largura;
- nomes de pessoas aparecem inteiros nas listas, e as seções que abrem e fecham dizem se estão abertas (`aria-expanded`);
- todo link leva a algum lugar (nada de `href="#"`).

Dentro de `frontend`:

```bash
npm test
```

## Estrutura

```text
Agendo/
├── backend/
│   ├── src/
│   │   ├── controllers/   regras de cada recurso
│   │   ├── routes/        rotas da API e validação de entrada
│   │   ├── middleware/    autenticação, validação e erros
│   │   ├── jobs/          fila de lembretes (BullMQ)
│   │   ├── utils/         cifragem do prontuário (AES-256-GCM)
│   │   └── prisma/        schema, migrations e seed
│   ├── scripts/           gerador da chave do prontuário
│   └── test/              testes com node:test
├── frontend/
│   └── src/
│       ├── pages/         telas de acesso, do paciente e do profissional
│       ├── components/    layout do painel e grade da agenda
│       ├── context/       sessão do usuário
│       ├── hooks/         consultas à API
│       ├── services/      cliente HTTP
│       └── utils/         datas, textos e regras das consultas, com testes
├── docs/
│   ├── semanas/           relatório de cada semana
│   ├── decisoes.md        decisões do P.O. e de técnica
│   ├── img/               imagens das telas
│   └── README.md          índice da documentação, planos e modelo de dados
└── CHANGELOG.md           histórico de mudanças por semana
```

## Roteiro

- [x] Prontuário cifrado e versionado no banco, com consentimento, vínculo e log de acesso
- [x] Gatilhos que impedem alterar ou apagar o histórico
- [x] Painel responsivo: menu em gaveta, agenda com seletor de dias e lista de pacientes em cartões
- [x] Agenda em grade de horários, com as visões Dia, Semana e Lista
- [x] Registro de presença (compareceu ou faltou) e cancelamento só antes do horário
- [x] Testes automáticos no frontend, também no CI
- [x] Marcar consulta só com o teclado, também com leitor de tela
- [x] Telas conferidas em 8 tamanhos, de 320 a 1920 px, com alvos de 44 px e campos de 16 px no celular
- [x] Termos de Uso e Política de Privacidade em rascunho, abertos pelo Cadastro e pela página inicial
- [x] Perfil salvo nas Configurações, com o endereço do consultório e os botões do Waze e do Google Maps
- [x] Observações práticas da consulta, cifradas e só do profissional, na janela da consulta
- [ ] Termos e Política revisados, com as decisões do grupo e revisão jurídica
- [x] Rotas do prontuário: leitura, criação e edição, com registro de cada acesso
- [ ] Tela de consentimento no cadastro do paciente
- [ ] Confirmação da consulta pelo profissional, criando o vínculo
- [ ] Fuso horário único na agenda: UTC no banco e horário de Brasília na tela
- [x] Garantia, no banco, de um só agendamento por horário de cada profissional
- [ ] Tokens em cookies `httpOnly` e token de renovação guardado com hash
- [ ] Recuperação de senha e lembretes por e-mail de verdade
- [x] Backup cifrado do banco, com teste de restauração ([`docs/backup.md`](docs/backup.md))

O plano detalhado está em [`docs/plano-melhorias.md`](docs/plano-melhorias.md).

## Documentação

- [`CHANGELOG.md`](CHANGELOG.md): o que mudou em cada semana, em poucas linhas.
- [`docs/semanas`](docs/semanas): o relatório de cada semana, com antes e depois, como testar e o que falta. O mais recente é o da [etapa 4, Dias 22 a 30](docs/semanas/2026-12-18.md).
- [`docs/decisoes.md`](docs/decisoes.md): as decisões do P.O. e de técnica, com data e motivo.
- [`docs/README.md`](docs/README.md): o índice de todos os documentos.

## Como o projeto é desenvolvido

- Cada tarefa tem a sua branch e entra por pull request, com commits pequenos.
- Mudanças em autenticação, banco e prontuário passam pela revisão do Q.A. antes de entrar na `main`.
- Testes automatizados rodam a cada pull request (GitHub Actions).
- Parte do código é escrita com apoio do Claude Code, seguindo as regras do [`CLAUDE.md`](CLAUDE.md): nenhum dado real, nenhum segredo no repositório e sigilo do prontuário em primeiro lugar. Toda mudança é lida e testada pela equipe antes de entrar.

## Equipe

Projeto Integrador do curso de Análise e Desenvolvimento de Sistemas da Universidade de Sorocaba (UNISO), 2026.

| Integrante | Papel |
|---|---|
| Giovanni Breda ([@GcBreda](https://github.com/GcBreda)) | Product Owner |
| Ketilyn Biason Silva | Desenvolvedora |
| Lucas Albino | Desenvolvedor |
| Mateus Alves | Desenvolvedor |
| Thiago Yamada | Desenvolvedor |
| Matheus Casaburi de Oliveira | Q.A. |

## Licença

Este repositório não tem licença de código aberto. O código está público para leitura e avaliação, mas todos os direitos são reservados aos autores. Para usar qualquer parte dele em outro projeto, fale com a equipe.
