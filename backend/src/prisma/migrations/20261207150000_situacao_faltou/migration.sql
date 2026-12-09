-- Situação nova da consulta: FALTOU. Depois do horário de início, o profissional registra
-- se o paciente compareceu (REALIZADO, que já existia) ou não compareceu (FALTOU).
-- Não muda nenhuma consulta que já existe.
--
-- No PostgreSQL 12 ou mais novo, ADD VALUE pode rodar dentro da transação da migration,
-- desde que o valor novo não seja usado nela (aqui ele não é).

-- AlterEnum
ALTER TYPE "StatusAgendamento" ADD VALUE 'FALTOU';
