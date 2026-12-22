-- Aprovação do cadastro do profissional (22/12). Antes, qualquer CRP digitado no Cadastro
-- aparecia na lista pública na mesma hora.

-- CreateEnum
CREATE TYPE "SituacaoCadastro" AS ENUM ('EM_ANALISE', 'APROVADO', 'RECUSADO');

-- AlterTable
ALTER TABLE "profissionais" ADD COLUMN     "avaliado_em" TIMESTAMP(3),
ADD COLUMN     "avaliado_por" TEXT,
ADD COLUMN     "situacao" "SituacaoCadastro" NOT NULL DEFAULT 'EM_ANALISE';

-- Quem já estava ativo continua aparecendo: conta como aprovado (sem avaliado_por: foi esta migration)
UPDATE "profissionais" SET "situacao" = 'APROVADO' WHERE "ativo" = true;
