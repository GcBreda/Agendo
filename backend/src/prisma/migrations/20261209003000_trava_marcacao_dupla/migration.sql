-- Trava contra marcação dupla, no próprio banco (plano de segurança, item 5, aprovado em 08/12/2026).
-- Duas consultas em aberto (PENDENTE ou CONFIRMADO) no mesmo horário do mesmo profissional: o banco recusa
-- a segunda, e o servidor responde 409 "Horário já ocupado.". Cancelada, realizada e falta não entram:
-- cancelar libera o horário.
-- É a segunda trava. A primeira está em agendamento.controller.js (criar): a transação trava a linha do
-- profissional enquanto confere a agenda e grava. Não muda nenhuma consulta que já existe.
--
-- ATENÇÃO, o Prisma 5 não descreve índice com WHERE (índice parcial) no schema.prisma.
-- Ao criar uma migration nova, use "npx prisma migrate dev --create-only" e leia o migration.sql antes de
-- aplicar: se aparecer DROP INDEX "agendamentos_horario_em_aberto_key", apague essa linha.
-- O teste padroes-seguros.test.js falha se alguma migration apagar este índice.
--
-- Se esta migration falhar com "could not create unique index", o banco já tem consultas em aberto repetidas
-- no mesmo horário, de antes desta trava. Para ver quais:
--   SELECT profissional_id, data_hora, count(*) FROM agendamentos
--   WHERE status IN ('PENDENTE', 'CONFIRMADO') GROUP BY 1, 2 HAVING count(*) > 1;
-- Cancele as que sobram pela tela e rode a migration de novo.

-- CreateIndex
CREATE UNIQUE INDEX "agendamentos_horario_em_aberto_key"
  ON "agendamentos" ("profissional_id", "data_hora")
  WHERE "status" IN ('PENDENTE', 'CONFIRMADO');
