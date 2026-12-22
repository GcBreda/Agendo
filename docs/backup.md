# Backup cifrado: fazer, testar e restaurar

O backup é uma cópia do banco inteiro num arquivo cifrado (AES-256-GCM). Ele existe para o dia em que o computador quebra, o banco se perde ou alguém apaga o que não devia. Os comandos rodam na pasta `backend`.

| Comando | O que faz |
|---|---|
| `npm run backup` | Copia o banco, cifra, relê o arquivo para conferir e apaga as cópias vencidas |
| `npm run backup:testar` | Restaura o último backup num banco provisório, confere e apaga o provisório |
| `npm run backup:restaurar -- arquivo.bak nome_do_banco` | Restaura num banco novo, para usar de verdade |

Nenhum deles muda o banco em uso.

## Preparar (uma vez)

1. Crie uma pasta para os backups **fora da pasta do projeto**, por exemplo `C:\Backups\agendo`.
2. Gere a chave do backup. Ela vai para o `.env` e não aparece na tela:

   ```powershell
   node scripts/gerar-chave-backup.js
   ```

3. No `backend\.env`, preencha as pastas com barra comum. Entre aspas, a barra invertida quebra o caminho:

   ```
   BACKUP_DIR="C:/Backups/agendo"
   BACKUP_DIR_COPIA="D:/agendo"
   ```

   A segunda pasta é opcional, mas é ela que salva os dados se o computador quebrar: um HD externo, ou uma pasta que sincroniza com a nuvem. O arquivo já chega lá cifrado.

4. Guarde a `BACKUP_KEY` e a `PRONTUARIO_KEY` num gerenciador de senhas e numa segunda cópia fora do computador, **nunca junto dos backups**. Sem a primeira, o backup não abre. Sem a segunda, os prontuários dentro dele não abrem.
5. Rode `npm run backup` e `npm run backup:testar`.

O script acha sozinho o `pg_dump` do PostgreSQL instalado em `C:\Program Files\PostgreSQL`. Se ele estiver em outro lugar, defina `PG_BIN` no `.env` com a pasta `bin`. O usuário da `DATABASE_URL` precisa poder criar bancos, por causa do teste e da restauração; o `postgres` pode.

## Todo dia, sozinho (Agendador de Tarefas do Windows)

No PowerShell, troque o caminho do projeto e rode uma vez:

```powershell
$pasta = "C:\caminho\do\Agendo\backend"
$acao = New-ScheduledTaskAction -Execute "cmd.exe" -Argument '/c npm run backup >> C:\Backups\agendo\registro.txt 2>&1' -WorkingDirectory $pasta
$hora = New-ScheduledTaskTrigger -Daily -At 12:30
$opcoes = New-ScheduledTaskSettingsSet -StartWhenAvailable
Register-ScheduledTask -TaskName "Agendo backup" -Action $acao -Trigger $hora -Settings $opcoes
```

`StartWhenAvailable` faz a tarefa rodar assim que o computador ligar, se ele estava desligado na hora. O `registro.txt` guarda o resultado de cada dia, sem dados de pacientes. **Ninguém é avisado quando falha:** olhe o fim desse arquivo toda semana e procure por `BACKUP NÃO CONCLUÍDO`.

## Todo mês: provar que volta

Rode `npm run backup:testar`. Um backup que nunca foi restaurado não conta. O teste confere:

- as linhas de cada tabela, contra a contagem feita na hora do backup;
- os gatilhos que protegem o histórico do prontuário e o registro de acessos;
- se a `PRONTUARIO_KEY` de hoje abre o prontuário mais recente.

## Se precisar restaurar

1. Pare o backend.
2. Rode `npm run backup:restaurar -- C:/Backups/agendo/agendo-AAAA-MM-DD-HHMMSS.bak agendo_restaurado`. O nome precisa ser de um banco que não existe. A hora no nome do arquivo é a UTC, três horas à frente de Brasília.
3. No `.env`, troque o nome do banco na `DATABASE_URL` por `agendo_restaurado`.
4. **Antes de abrir para os usuários**, refaça o que aconteceu depois do backup. Ele não sabe de um consentimento revogado, de um cadastro recusado ou de um dado apagado a pedido do titular nesse intervalo: sem esse passo, um prontuário que o paciente fechou volta a abrir.
5. Anote a data, o motivo e quem restaurou. Perda de dados de saúde pode ser um incidente a comunicar (LGPD, art. 48): em dúvida, procure orientação jurídica.

## Quanto tempo cada cópia dura

Ficam a última cópia de cada um dos 30 dias mais recentes e a primeira de cada um dos 12 meses mais recentes. As outras são apagadas, só depois que a cópia nova foi conferida, e só arquivos com o nome exato dos backups.

A guarda de 20 anos do prontuário é do banco em uso, e não do backup. E o que for apagado do banco continua nas cópias até elas vencerem, em até cerca de um ano. A Política de Privacidade precisa dizer isso, com revisão jurídica.

## O que o backup não faz

- Não guarda o `.env` nem as chaves.
- Não envia nada para a nuvem por conta própria.
- Não protege contra quem tem acesso ao computador e às pastas: um vírus pode apagar as duas cópias. Por isso o HD externo deve ficar desligado quando não estiver em uso, ou a pasta da nuvem deve guardar versões antigas.
- Não cobre o que foi feito depois da última cópia: até um dia de trabalho.
