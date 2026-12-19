-- Forma de atendimento e endereço do consultório, que o profissional salva no próprio perfil (Dia 27).
-- Só acrescenta: um tipo novo e 8 colunas opcionais. Nada é apagado nem mudado, e quem já existe
-- fica com "não informado" até salvar o perfil.

-- CreateEnum
CREATE TYPE "ModalidadeAtendimento" AS ENUM ('PRESENCIAL', 'ONLINE', 'PRESENCIAL_E_ONLINE');

-- AlterTable
ALTER TABLE "profissionais" ADD COLUMN     "endereco_bairro" TEXT,
ADD COLUMN     "endereco_cep" TEXT,
ADD COLUMN     "endereco_cidade" TEXT,
ADD COLUMN     "endereco_complemento" TEXT,
ADD COLUMN     "endereco_numero" TEXT,
ADD COLUMN     "endereco_rua" TEXT,
ADD COLUMN     "endereco_uf" TEXT,
ADD COLUMN     "modalidade" "ModalidadeAtendimento";
