# Migrations: como criar, aplicar e o que fazer se uma falhar

Uma migration é um arquivo SQL que muda a estrutura do banco de um jeito registrado e repetível. Elas ficam em `backend/src/prisma/migrations/`, e o Prisma aplica na ordem do nome, que começa pela data. Os comandos abaixo rodam na pasta `backend`. Nenhuma migration é aplicada no `agendo_db` sem a aprovação do P.O., e os testes usam só bancos terminados em `_test`.

## Antes de tudo: a trava contra marcação dupla

A migration `20261209003000_trava_marcacao_dupla` cria o índice `agendamentos_horario_em_aberto_key`. Ele aceita uma só consulta em aberto (pendente ou confirmada) por profissional e horário.

Esse índice tem uma condição, `WHERE status IN ('PENDENTE', 'CONFIRMADO')`, e o `schema.prisma` do Prisma 5 não descreve índice com condição. Por isso, sempre que o Prisma gera uma migration nova, ele acha que o índice está sobrando e escreve sozinho um `DROP INDEX` dele.

## Criar uma migration nova

1. Mude o `src/prisma/schema.prisma`.
2. Rode `npm run db:migrate -- --name nome_curto`. Desde 17/12, esse comando só cria o arquivo (`prisma migrate dev --create-only`) e não aplica nada.
3. Abra o `migration.sql` novo e leia. Se aparecer `DROP INDEX "agendamentos_horario_em_aberto_key";`, apague essa linha e o comentário `-- DropIndex` acima dela. A exceção é mudar a lista de situações, na seção abaixo.
4. Rode `npm test`. O `test/padroes-seguros.test.js` falha se alguma migration apagar a trava sem recriá-la.
5. Aplique com `npm run db:migrate:aplicar`, que roda `prisma migrate deploy` e depois `prisma generate`.
6. Aplique também no banco de teste, com o comando da seção [Testes do README](../README.md#testes).

Por que aplicar com `migrate deploy`, e não com `prisma migrate dev`? O `migrate dev` compara o banco com o schema, acha o índice sobrando, e gera e aplica na hora uma migration que apaga a trava. O `migrate deploy` só aplica os arquivos que já existem.

## Mudar a lista de situações das consultas

Para tirar ou renomear um valor da lista `StatusAgendamento`, o Prisma recria o tipo: renomeia o antigo, cria o novo e troca o tipo da coluna `status`. Com o índice da trava no caminho, o PostgreSQL recusa com `operator does not exist: "StatusAgendamento" = "StatusAgendamento_old"`. Isso foi conferido num banco de teste em 17/12.

Nesse caso, a mesma migration precisa:

1. apagar o índice antes de mexer no tipo: `DROP INDEX "agendamentos_horario_em_aberto_key";`
2. recriar o índice no fim, com a condição:

```sql
CREATE UNIQUE INDEX "agendamentos_horario_em_aberto_key" ON "agendamentos"("profissional_id", "data_hora")
  WHERE "status" IN ('PENDENTE', 'CONFIRMADO');
```

O teste-guarda aceita esse caso: apagar e recriar, com `WHERE`, no mesmo arquivo. Ele continua barrando:
- só apagar;
- recriar sem `WHERE`;
- apagar depois de criar.

A condição do índice precisa ser igual às situações em aberto do código, `STATUS_QUE_OCUPAM` e `SITUACOES_EM_ABERTO` em `src/controllers/agendamento.controller.js`. Acrescentar um valor novo à lista (`ALTER TYPE ... ADD VALUE`) não mexe no índice.

## Migrations de 19/12/2026 (Dias 27 e 30)

| Migration | O que faz | Cuidado |
|---|---|---|
| `20261219140000_perfil_do_profissional` | Cria o tipo `ModalidadeAtendimento` e 8 colunas opcionais em `profissionais`: a forma de atendimento e o endereço do consultório. | Só acrescenta: nada é apagado, e quem já existe fica com "não informado". |
| `20261219160000_observacoes_cifradas` | Cria a tabela `observacoes_consulta`, com o texto das observações cifrado, e apaga a coluna `agendamentos.observacoes`, que era de texto aberto. | **Apaga o que houver na coluna antiga.** Nenhuma tela gravava nela, e no projeto só há dados fictícios. Se alguém fez testes pela API e quer guardar algo, copie antes. |

- **Como foram escritas:** à mão, no formato que o Prisma gera, porque os motores do Prisma não baixam no ambiente onde foram feitas. Nenhuma tem `DROP INDEX` da trava, e o `padroes-seguros.test.js` confere.
- **Como aplicar:** dentro de `backend`, `npm run db:migrate:aplicar`, no `agendo_db` (com a aprovação do P.O.) e no banco de teste. A observação cifrada usa a chave `PRONTUARIO_KEY` do `.env`: sem ela, as rotas das observações respondem 503.
- **Como foram conferidas:** aplicadas pelo `psql` num banco de teste descartável e testadas no PostgreSQL de verdade (`test/perfil-banco.test.js` e `test/observacoes-banco.test.js`). Falta aplicar no Windows do grupo.
- **Numa migration futura:** se o Prisma gerar mudanças nessas colunas ou nessa tabela sem você ter mexido nelas no schema, leia o SQL antes de aplicar. Pode ser diferença de formato do SQL escrito à mão.

## Migrations de 22/12/2026 (administrador e prontuário)

| Migration | O que faz | Cuidado |
|---|---|---|
| `20261222150000_perfil_admin` | Acrescenta `ADMIN` ao tipo `Perfil` e um motivo ao log de acesso. | O PostgreSQL não tira com facilidade um valor de um tipo: só anda para a frente. |
| `20261222150500_aprovacao_do_profissional` | Cria a situação do cadastro do profissional, com quem avaliou e quando. | Quem estava ativo fica aprovado; os outros ficam em análise. |
| `20261222160000_vinculo_unico` | Cria o índice `vinculos_em_aberto_key` e o vínculo das consultas já realizadas. | O Prisma 5 não descreve este índice: apague um `DROP INDEX` dele se aparecer. O `padroes-seguros.test.js` confere. |

Aplicar como as de 19/12: `npm run db:migrate:aplicar` em `backend`, no `agendo_db` (com a aprovação do P.O.) e no banco de teste. Também foram escritas à mão e conferidas pelo `psql` num banco de teste.

## Se uma migration falhar

Exemplo: a migration da trava falha com `could not create unique index "agendamentos_horario_em_aberto_key"` quando o banco já tem duas consultas em aberto no mesmo horário do mesmo profissional, de antes da trava.

Depois de uma migration que falhou, o Prisma não aplica mais nenhuma até alguém resolver: a falha fica registrada na tabela `_prisma_migrations`. No site de demonstração, o Render roda `migrate deploy` antes de ligar o servidor, então o site não sobe.

**1. Veja quais horários se repetem:**

```sql
SELECT profissional_id, data_hora, count(*) FROM agendamentos
WHERE status IN ('PENDENTE', 'CONFIRMADO') GROUP BY 1, 2 HAVING count(*) > 1;
```

**2. Resolva as repetidas.**

- **Banco de desenvolvimento, só com dados fictícios:** o caminho mais curto é recriar o banco.
  - Rode `npx prisma migrate reset`, que apaga tudo e aplica todas as migrations de novo.
  - Depois rode `npm run db:seed`.
  - O reset também limpa o registro da falha. Pule para o passo 5.
- **Banco com dados que importam:** escolha com o P.O. qual consulta fica em cada horário e cancele as outras pelo id.

```sql
SELECT id, status, criado_em FROM agendamentos
WHERE profissional_id = '<id do profissional>' AND data_hora = '<data e hora>'
  AND status IN ('PENDENTE', 'CONFIRMADO')
ORDER BY criado_em;

UPDATE agendamentos SET status = 'CANCELADO' WHERE id IN ('<id da consulta que sai>');
```

Não dá para fazer isso pela tela. Desde 07/12, consulta que já passou não pode ser cancelada, e registrar presença ou falta numa consulta que não aconteceu deixaria o histórico errado.

**3. Marque a migration que falhou como desfeita:**

```
npx prisma migrate resolve --rolled-back 20261209003000_trava_marcacao_dupla
```

**4. Aplique de novo:** `npm run db:migrate:aplicar`.

**5. Confira:** `npx prisma migrate status` deve dizer que o banco está em dia.

**Não edite** o `migration.sql` de uma migration que já foi aplicada em algum banco. O Prisma guarda uma assinatura de cada uma, e o `migrate dev` pede para apagar o banco se ela mudar. Por isso, o comentário dentro da migration da trava ainda diz "cancele as que sobram pela tela". Esse caminho não funciona: vale o passo a passo acima.

## Como isto foi conferido (17/12/2026)

- **Num banco de teste descartável, com o SQL das migrations aplicado pelo `psql`:**
  - a falha com duas consultas repetidas;
  - o SELECT;
  - o cancelamento pelo id;
  - a migration aplicada de novo;
  - a trava recusando um horário repetido.
- **A troca da lista de situações:** falha com o índice no caminho e passa com o índice apagado e recriado na mesma migration.
- **Comandos do Prisma:** `resolve`, `deploy`, `reset` e `status` não rodam no ambiente onde isso foi conferido, porque os motores do Prisma não baixam lá. Eles seguem a documentação do Prisma, [Patching & hotfixing](https://www.prisma.io/docs/orm/prisma-migrate/workflows/patching-and-hotfixing). Falta conferir no computador do grupo.
