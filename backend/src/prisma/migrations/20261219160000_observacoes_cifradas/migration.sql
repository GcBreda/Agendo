-- Observações práticas da consulta, cifradas (Dia 30). Só o profissional da consulta escreve e lê.
-- O texto fica em observacoes_consulta, cifrado com AES-256-GCM (IV aleatório e auth tag), e nunca em
-- texto aberto.
-- A coluna antiga agendamentos.observacoes, de texto aberto, sai: só o paciente gravava, pela API, e
-- nenhuma tela usava. ATENÇÃO: o que houver nessa coluna é apagado (no projeto, só dados fictícios).

-- AlterTable
ALTER TABLE "agendamentos" DROP COLUMN "observacoes";

-- CreateTable
CREATE TABLE "observacoes_consulta" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "conteudo_cifrado" BYTEA NOT NULL,
    "iv" BYTEA NOT NULL,
    "auth_tag" BYTEA NOT NULL,
    "chave_id" INTEGER NOT NULL DEFAULT 1,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "observacoes_consulta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "observacoes_consulta_agendamento_id_key" ON "observacoes_consulta"("agendamento_id");

-- AddForeignKey
ALTER TABLE "observacoes_consulta" ADD CONSTRAINT "observacoes_consulta_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
