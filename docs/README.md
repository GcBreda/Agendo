# Documentação do Agendô

Índice dos documentos do projeto. Todos usam dados fictícios.

## Mudanças e decisões

| Documento | O que tem |
|---|---|
| [`../CHANGELOG.md`](../CHANGELOG.md) | Histórico de mudanças, semana a semana, em poucas linhas |
| [`semanas/`](semanas) | Relatório de cada semana: o que mudou, antes e depois, como testar e o que falta |
| [`semanas/2026-12-22.md`](semanas/2026-12-22.md) | 22 de dezembro de 2026: correções do diagnóstico, administrador e prontuário |
| [`semanas/2026-12-18.md`](semanas/2026-12-18.md) | Etapa 4, Dias 22 a 30 (17 a 19 de dezembro de 2026): Material de apoio, próxima consulta, esconder os valores, planilha do ano, perfil salvo nas Configurações, endereço com Waze e Google Maps e observações cifradas |
| [`semanas/2026-12-14.md`](semanas/2026-12-14.md) | Semana de 11 a 17 de dezembro de 2026: telas no celular e em telas grandes (alvos de 44 px, campos de 16 px, título inteiro, o que não cabia na tela, linhas longas, nomes inteiros, `aria-expanded`), aba Testes, a conferência da etapa 2 e a etapa 3 de segurança e LGPD (Dias 16 a 21, com os Termos de Uso e a Política de Privacidade em rascunho) |
| [`semanas/2026-12-07.md`](semanas/2026-12-07.md) | Semana de 1 a 8 de dezembro de 2026: agenda em grade, registro de presença, trava do cancelamento, Configurações sem aviso falso, cinco correções de segurança, Agendar com teclado e correções de tela |
| [`decisoes.md`](decisoes.md) | Decisões do P.O. e de técnica, com data e motivo |

## Planos e roteiros

| Documento | O que tem |
|---|---|
| [`plano.md`](plano.md) | Plano de desenvolvimento (novembro de 2026) |
| [`plano-melhorias.md`](plano-melhorias.md) | Plano de melhorias (10/11/2026) |
| [`testes-implementacoes.md`](testes-implementacoes.md) | Roteiro de testes da branch `teste/implementacoes` (23/11/2026) |

## Referência técnica

| Documento | O que tem |
|---|---|
| [`banco.md`](banco.md) | Modelo de dados e limites conhecidos (Anexo A) |
| [`migrations.md`](migrations.md) | Como criar e aplicar migrations, mudar a lista de situações e o que fazer se uma falhar |
| [`backup.md`](backup.md) | Backup cifrado: preparar, rodar todo dia, testar e restaurar |
| [`demo-online.md`](demo-online.md) | Como funciona a demonstração online |
| [`img/`](img) | Imagens das telas usadas no README e nos relatórios |

## Como manter

- **Toda semana com mudança:**
  - crie `semanas/AAAA-MM-DD.md`, com a data da segunda-feira da semana;
  - acrescente a semana no topo do [`CHANGELOG.md`](../CHANGELOG.md).
- **Decisões:** quando o P.O. decidir algo, acrescente uma linha no topo de [`decisoes.md`](decisoes.md).
- **Imagens:** as de um relatório ficam em `img/semana-AAAA-MM-DD/`.
- **Dados:** use só dados fictícios. Nenhum documento leva dado real de paciente, senha ou chave.
