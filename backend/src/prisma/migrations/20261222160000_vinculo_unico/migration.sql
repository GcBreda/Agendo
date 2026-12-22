-- Vínculo profissional ↔ paciente (22/12), criado quando o profissional confirma uma consulta ou
-- registra que o paciente compareceu. É ele que, junto com o consentimento, abre o prontuário.

-- No máximo um vínculo em aberto por par. O Prisma 5 não descreve índice com WHERE no schema:
-- se uma migration nova trouxer DROP INDEX deste índice, apague a linha (docs/migrations.md).
CREATE UNIQUE INDEX "vinculos_em_aberto_key" ON "vinculos"("profissional_id", "paciente_id")
  WHERE "fim_em" IS NULL;

-- Consultas já realizadas: o profissional registrou que atendeu a pessoa, então o vínculo já existia
-- de fato. Sem isto, as sessões de antes de hoje não poderiam receber anotação.
-- O prontuário continua fechado até o paciente aceitar o termo.
INSERT INTO "vinculos" ("id", "profissional_id", "paciente_id", "inicio_em", "criado_em")
SELECT gen_random_uuid()::text, a."profissional_id", a."paciente_id", MIN(a."data_hora"), CURRENT_TIMESTAMP
FROM "agendamentos" a
WHERE a."status" = 'REALIZADO'
  AND NOT EXISTS (SELECT 1 FROM "vinculos" v
    WHERE v."profissional_id" = a."profissional_id" AND v."paciente_id" = a."paciente_id" AND v."fim_em" IS NULL)
GROUP BY a."profissional_id", a."paciente_id";
