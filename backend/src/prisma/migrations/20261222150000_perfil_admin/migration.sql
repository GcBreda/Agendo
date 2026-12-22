-- Perfil de administrador (22/12): quem aprova o cadastro de um profissional.
-- Fica numa migration só dela porque o PostgreSQL não deixa usar um valor novo de enum
-- na mesma transação em que ele foi criado.

-- AlterEnum
ALTER TYPE "Perfil" ADD VALUE 'ADMIN';

-- AlterEnum
ALTER TYPE "MotivoNegado" ADD VALUE 'PROFISSIONAL_NAO_APROVADO';
