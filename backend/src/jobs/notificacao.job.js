// backend/src/jobs/notificacao.job.js
// BullMQ: agenda lembretes automáticos quando um agendamento é criado

const { Queue, Worker } = require('bullmq')
const { prisma } = require('../prisma/client')
const { resumoDoErro, registrar } = require('../utils/log')

// Em produção sem REDIS_URL (como na demonstração online), os lembretes ficam desligados
// e o agendamento continua funcionando. Em desenvolvimento e nos testes, usa o Redis local.
const filaAtiva = Boolean(process.env.REDIS_URL) || process.env.NODE_ENV !== 'production'

const redisConnection = process.env.REDIS_URL
  ? { url: process.env.REDIS_URL }
  : { host: 'localhost', port: 6379 }

const notificacaoQueue = filaAtiva ? new Queue('notificacoes', { connection: redisConnection }) : null

if (!filaAtiva) {
  registrar.info('[Lembretes] REDIS_URL não definida em produção: lembretes desligados nesta instância.')
}

// ── Agenda os 3 lembretes para um agendamento ────────────────
async function agendarNotificacoes(agendamento) {
  if (!filaAtiva) return

  const dataConsulta = new Date(agendamento.dataHora)

  const lembretes = [
    { antecedencia: 3 * 24 * 60 * 60 * 1000, tipo: '3_DIAS_ANTES'  },
    { antecedencia: 1 * 24 * 60 * 60 * 1000, tipo: '1_DIA_ANTES'   },
    { antecedencia: 2 * 60 * 60 * 1000,       tipo: '2_HORAS_ANTES' }
  ]

  for (const lembrete of lembretes) {
    const dispararEm = new Date(dataConsulta.getTime() - lembrete.antecedencia)
    const delay = dispararEm.getTime() - Date.now()

    // Só agenda se ainda está no futuro
    if (delay > 0) {
      await notificacaoQueue.add(
        'enviar-lembrete',
        {
          agendamentoId:  agendamento.id,
          pacienteId:     agendamento.pacienteId,
          profissionalId: agendamento.profissionalId,
          dataHora:       agendamento.dataHora,
          tipo:           lembrete.tipo
        },
        { delay }
      )
    }
  }
}

// ── Worker: processa os jobs da fila ─────────────────────────
async function processarLembrete(job) {
  const { agendamentoId, tipo } = job.data

  // Verifica se o agendamento ainda está ativo
  const agendamento = await prisma.agendamento.findUnique({
    where: { id: agendamentoId },
    include: {
      paciente:     { include: { usuario: true } },
      profissional: { include: { usuario: true } }
    }
  })

  if (!agendamento || agendamento.status === 'CANCELADO') return

  // Destinatário e texto do e-mail: serão usados pelo envio de verdade, que ainda não existe
  const emailPaciente = agendamento.paciente.usuario.email
  const nomeProfissional = agendamento.profissional.usuario.nome
  const dataFormatada = new Date(agendamento.dataHora).toLocaleString('pt-BR')

  const mensagens = {
    '3_DIAS_ANTES':  `Lembrete: sua consulta com ${nomeProfissional} está em 3 dias — ${dataFormatada}.`,
    '1_DIA_ANTES':   `Sua sessão é amanhã! ${nomeProfissional} às ${dataFormatada}. Confirme sua presença.`,
    '2_HORAS_ANTES': `Sua consulta começa em 2 horas. ${nomeProfissional} — ${dataFormatada}.`
  }

  // Envio simulado (CLAUDE.md). O log mostra só o tipo e a consulta: o e-mail e a mensagem
  // (com o nome do profissional) ficam fora. Em produção: chamar aqui o serviço de e-mail escolhido
  // (SendGrid, por exemplo). O nodemailer saiu no Dia 17: não era usado e tinha alerta de segurança.
  registrar.info(`[Lembrete simulado] ${tipo} da consulta ${agendamento.id}`)

  await prisma.notificacao.create({
    data: {
      usuarioId:     agendamento.paciente.usuarioId,
      agendamentoId: agendamento.id,
      tipo,
      canal:         'EMAIL',
      status:        'ENVIADA',
      agendadoPara:  new Date(),
      enviadoEm:     new Date()
    }
  })
}

const worker = filaAtiva
  ? new Worker('notificacoes', processarLembrete, { connection: redisConnection })
  : null

if (worker) {
  worker.on('failed', (job, err) => {
    registrar.erro(`[Lembrete falhou] job ${job?.id}: ${resumoDoErro(err)}`)
  })
}

// ── Fecha fila e worker (usado pelos testes para encerrar o processo limpo) ──
async function fecharNotificacoes() {
  if (!filaAtiva) return
  // Espera o worker terminar de iniciar: fechar antes disso deixa um timer de 30 s
  // da BullMQ (checagem de jobs travados) segurando o processo.
  await worker.waitUntilReady()
  await worker.close()
  await notificacaoQueue.close()
}

module.exports = { agendarNotificacoes, fecharNotificacoes }
