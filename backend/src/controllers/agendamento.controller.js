// backend/src/controllers/agendamento.controller.js
const { prisma }  = require('../prisma/client')
// O módulo inteiro (e não só a função): assim o teste troca agendarNotificacoes por uma fila parada
const notificacoes = require('../jobs/notificacao.job')
const { resumoDoErro, registrar } = require('../utils/log')
const { instanteBrasilia, diaDaSemana, limitesDoDia, horaBrasilia, dataBrasilia } = require('../utils/fuso')
const { garantirVinculo } = require('../utils/vinculo')
const { DIAS_SEMANA, horariosDoDia, semHorariosPassados, conferirNovaConsulta } = require('../utils/agenda')

// Consultas que ocupam horário na agenda
const STATUS_QUE_OCUPAM = ['PENDENTE', 'CONFIRMADO']

// Consultas em aberto: ainda podem ser canceladas (antes do horário) ou ter a presença registrada (depois).
// Realizada, falta e cancelada são finais: não mudam mais.
const SITUACOES_EM_ABERTO = ['PENDENTE', 'CONFIRMADO']

const NAO_CANCELA   = 'Esta consulta não pode mais ser cancelada.'
const JA_REGISTRADA = 'Esta consulta já foi registrada ou cancelada.'

// Do profissional, nas consultas, só o que as telas usam: o id e o nome (lista explícita, Dia 27).
// Com "include", toda coluna nova do profissional, como o endereço do consultório, iria para os
// pacientes sem nenhuma linha de código dizer isso. O e-mail já tinha saído no Dia 18.
const PROFISSIONAL_NA_CONSULTA = { select: { id: true, usuario: { select: { nome: true } } } }

// Do paciente, só o que as telas mostram: o nome e, para o profissional, o plano de saúde (Pacientes).
// Antes ia o registro inteiro, com a data de nascimento, a carteirinha e as observações, que nenhuma
// tela usava (falha 6 do diagnóstico de 22/12; LGPD, art. 6º, III: necessidade).
const PACIENTE_NA_CONSULTA = { select: { id: true, usuario: { select: { nome: true } } } }
const PACIENTE_PARA_O_PROFISSIONAL = { select: { ...PACIENTE_NA_CONSULTA.select, planoSaude: true } }

// Para o paciente, também onde é a consulta (Dia 29): a forma de atendimento e o endereço do
// consultório. Rua, número, complemento e CEP só vão nas consultas em aberto: depois que a consulta
// acontece ou é cancelada, o paciente não precisa mais do endereço (LGPD, art. 6º, III: necessidade).
// Bairro, cidade e UF já são públicos (lista do Agendar).
const PROFISSIONAL_NA_CONSULTA_DO_PACIENTE = {
  select: {
    ...PROFISSIONAL_NA_CONSULTA.select,
    modalidade: true, enderecoRua: true, enderecoNumero: true, enderecoComplemento: true, enderecoCep: true,
    enderecoBairro: true, enderecoCidade: true, enderecoUf: true
  }
}
const ENDERECO_SO_EM_ABERTO = ['enderecoRua', 'enderecoNumero', 'enderecoComplemento', 'enderecoCep']

function enderecoSoEmAberto(agendamento) {
  if (SITUACOES_EM_ABERTO.includes(agendamento.status)) return agendamento
  const profissional = { ...agendamento.profissional }
  for (const campo of ENDERECO_SO_EM_ABERTO) delete profissional[campo]
  return { ...agendamento, profissional }
}

// Troca a situação numa operação só, e só se a consulta ainda estiver em aberto e no horário certo.
// Conferir num "if" e gravar depois deixaria uma brecha: com dois pedidos ao mesmo tempo
// (o paciente cancela enquanto o profissional registra a presença), o segundo apagaria o primeiro.
// Por isso o "where" leva a situação esperada e, desde o Dia 20, o horário: { gt: agora } para cancelar
// (antes do início) e { lte: agora } para registrar presença (a partir do início). Assim, se o horário
// de início passar entre a conferência e a gravação, nada é gravado.
// "update", e não "updateMany": ele exige o id, que é único. Se um dia o id vier undefined, o Prisma dá
// erro, em vez de alcançar todas as consultas em aberto. (O Prisma 5 aceita a situação e o horário no
// "where" do update: é o extendedWhereUnique, estável desde a versão 5.0.)
// Devolve a consulta atualizada, ou null se ela não está mais em aberto ou no horário (erro P2025).
async function mudarSituacao(id, novaSituacao, horario, cliente = prisma, situacoes = SITUACOES_EM_ABERTO) {
  try {
    return await cliente.agendamento.update({
      where: { id, status: { in: situacoes }, dataHora: horario },
      data:  { status: novaSituacao }
    })
  } catch (err) {
    if (err.code === 'P2025') return null
    throw err
  }
}

// Muda a situação e garante o vínculo, tudo ou nada. Confirmar e registrar "compareceu" são atos do
// profissional que dizem "eu atendo esta pessoa": é daí que nasce o vínculo que, com o consentimento do
// paciente, abre o prontuário (22/12). O profissional é travado antes, como ao marcar consulta.
function mudarSituacaoComVinculo({ id, profissionalId, pacienteId }, novaSituacao, horario, situacoes) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM profissionais WHERE id = ${profissionalId} FOR UPDATE`
    const atualizado = await mudarSituacao(id, novaSituacao, horario, tx, situacoes)
    if (atualizado) await garantirVinculo(tx, profissionalId, pacienteId)
    return atualizado
  })
}

// Faixas de atendimento do profissional num dia 'AAAA-MM-DD' e as consultas já marcadas nele
// (cada uma com a própria duração, para conferir sobreposição).
// cliente: o prisma de sempre ou, ao marcar consulta, a transação (para ler já com a trava do profissional)
async function agendaDoDia(profissional, data, cliente = prisma) {
  const diaSemana = DIAS_SEMANA[diaDaSemana(data)]
  const faixas = profissional.disponibilidades.filter(d => d.diaSemana === diaSemana && d.ativo)
  const marcadas = await cliente.agendamento.findMany({
    where: {
      profissionalId: profissional.id,
      dataHora: limitesDoDia(data),
      status: { in: STATUS_QUE_OCUPAM }
    },
    select: { dataHora: true, duracaoMin: true }
  })
  return {
    faixas,
    duracaoMin: profissional.duracaoPadrao,
    intervaloMin: profissional.intervaloMin ?? 0,
    ocupadas: marcadas.map(a => ({ inicio: horaBrasilia(a.dataHora), duracaoMin: a.duracaoMin }))
  }
}

// ── GET /api/agendamentos/disponiveis ────────────────────────
// Query: profissionalId, data (YYYY-MM-DD)
async function horariosDisponiveis(req, res, next) {
  try {
    const { profissionalId, data } = req.query
    if (!profissionalId || !data) {
      return res.status(400).json({ error: 'profissionalId e data são obrigatórios.' })
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      return res.status(400).json({ error: 'data deve estar no formato AAAA-MM-DD.' })
    }

    const profissional = await prisma.profissional.findUnique({
      where: { id: profissionalId },
      include: { disponibilidades: true }
    })
    if (!profissional) return res.status(404).json({ error: 'Profissional não encontrado.' })
    if (!profissional.ativo) return res.json({ horarios: [] })

    // Todas as faixas do dia, com a duração e o intervalo escolhidos pelo profissional
    // (utils/agenda.js); ocupado = encosta em alguma consulta já marcada.
    // Sem os que já passaram: hoje às 11:40, 09:00 não aparece mais como livre.
    const agora = new Date()
    const horarios = horariosDoDia(await agendaDoDia(profissional, data))
    res.json({ horarios: semHorariosPassados(horarios, { data, hoje: dataBrasilia(agora), agora: horaBrasilia(agora) }) })
  } catch (err) {
    next(err)
  }
}

// ── POST /api/agendamentos ───────────────────────────────────
async function criar(req, res, next) {
  try {
    // pagamentoId não é lido do pedido: o pagamento ainda é simulado, e qualquer id enviado pelo site
    // deixava a consulta "Confirmada" (ou dava erro 500, se o pagamento não existisse)
    // observacoes não entra mais (Dia 30): as observações práticas são do profissional, cifradas
    const { profissionalId, dataHora, tipoSessao } = req.body
    const pacienteId = req.user.id // vem do JWT — nunca do body

    // Busca o paciente pelo usuário autenticado
    const paciente = await prisma.paciente.findUnique({
      where: { usuarioId: pacienteId }
    })
    if (!paciente) return res.status(403).json({ error: 'Apenas pacientes podem agendar.' })

    // O site manda o horário escolhido em Brasília, sem fuso
    const instante = instanteBrasilia(dataHora)
    if (Number.isNaN(instante.getTime())) {
      return res.status(400).json({ error: 'Data e horário inválidos.' })
    }
    if (instante <= new Date()) {
      return res.status(400).json({ error: 'Não é possível agendar em data ou horário passado.' })
    }

    // O servidor confere o horário de novo: o que vem do site não é confiável.
    // Precisa ser um horário da grade do profissional (minuto cheio) e não pode encostar em outra consulta.
    const data = dataBrasilia(instante)
    const minutoCheio = instante.getUTCSeconds() === 0 && instante.getUTCMilliseconds() === 0

    // Marcação dupla: antes, dois pedidos ao mesmo tempo passavam juntos pela conferência e os dois
    // gravavam (no teste de 08/12, 6 pedidos simultâneos viraram 3 consultas no mesmo horário). Duas travas:
    // 1. Aqui: conferir e gravar numa transação que trava a linha do profissional no PostgreSQL
    //    (SELECT ... FOR UPDATE). Outra marcação do mesmo profissional espera esta terminar e só então
    //    confere a agenda, já vendo a consulta nova.
    // 2. No banco: o índice agendamentos_horario_em_aberto_key recusa duas consultas em aberto no mesmo
    //    horário do mesmo profissional (migration 20261209003000_trava_marcacao_dupla). O erro vira 409 abaixo.
    // Desde o Dia 20, o profissional (grade, duração e preço) é lido DEPOIS da trava, com a transação:
    // antes era lido antes dela, e uma mudança feita nesse meio tempo (o preço, por exemplo) não era vista.
    // O profissionalId chega como texto no formato UUID (agendamento.routes.js) e vai como parâmetro.
    const resultado = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM profissionais WHERE id = ${profissionalId} FOR UPDATE`

      const profissional = await tx.profissional.findUnique({
        where: { id: profissionalId },
        include: { disponibilidades: true }
      })
      if (!profissional || !profissional.ativo) return { motivo: 'SEM_PROFISSIONAL' }
      if (!minutoCheio) return { motivo: 'FORA_DA_AGENDA' }

      const motivo = conferirNovaConsulta({ hora: horaBrasilia(instante), ...(await agendaDoDia(profissional, data, tx)) })
      if (motivo) return { motivo }

      const agendamento = await tx.agendamento.create({
        data: {
          pacienteId:    paciente.id,
          profissionalId,
          pagamentoId:   null,
          dataHora:      instante,
          duracaoMin:    profissional.duracaoPadrao,
          valor:         profissional.valorSessao, // fica gravado: mudar o preço depois não muda esta consulta
          tipoSessao:    tipoSessao.toUpperCase(),
          status:        'PENDENTE' // até existir pagamento de verdade, toda consulta nasce pendente
        },
        include: {
          profissional: PROFISSIONAL_NA_CONSULTA,
          paciente:     PACIENTE_NA_CONSULTA
        }
      })
      return { agendamento }
    })

    if (resultado.motivo === 'SEM_PROFISSIONAL') return res.status(404).json({ error: 'Profissional não encontrado.' })
    if (resultado.motivo === 'FORA_DA_AGENDA') {
      return res.status(400).json({ error: 'Esse horário não está na agenda do profissional.' })
    }
    if (resultado.motivo === 'OCUPADO') return res.status(409).json({ error: 'Horário já ocupado.' })
    const { agendamento } = resultado

    // Lembretes em segundo plano: a resposta não espera a fila. Com o Redis (Memurai) parado, a fila
    // espera a conexão sem prazo: antes, a consulta era gravada e o paciente ficava sem resposta (e, ao
    // tentar de novo, recebia "Horário já ocupado"). Se a fila falhar, a consulta continua marcada.
    notificacoes.agendarNotificacoes(agendamento).catch(err =>
      registrar.erro(`[Lembretes] não agendados para a consulta ${agendamento.id}: ${resumoDoErro(err)}`))

    res.status(201).json({ agendamento })
  } catch (err) {
    // A trava do banco recusou (P2002: já existe consulta em aberto neste horário)
    if (err.code === 'P2002') return res.status(409).json({ error: 'Horário já ocupado.' })
    next(err)
  }
}

// ── GET /api/agendamentos ────────────────────────────────────
async function listar(req, res, next) {
  try {
    const usuario = req.user

    // Monta o filtro baseado no perfil — nunca confia em ID da query
    let where = {}
    if (usuario.perfil === 'PACIENTE') {
      const paciente = await prisma.paciente.findUnique({ where: { usuarioId: usuario.id } })
      if (!paciente) return res.status(404).json({ error: 'Cadastro não encontrado.' })
      where = { pacienteId: paciente.id }
    } else {
      const profissional = await prisma.profissional.findUnique({ where: { usuarioId: usuario.id } })
      if (!profissional) return res.status(404).json({ error: 'Cadastro não encontrado.' })
      where = { profissionalId: profissional.id }
    }

    const ehPaciente = usuario.perfil === 'PACIENTE'
    const agendamentos = await prisma.agendamento.findMany({
      where,
      include: {
        profissional: ehPaciente ? PROFISSIONAL_NA_CONSULTA_DO_PACIENTE : PROFISSIONAL_NA_CONSULTA,
        paciente:     ehPaciente ? PACIENTE_NA_CONSULTA : PACIENTE_PARA_O_PROFISSIONAL,
        pagamento:    { select: { valor: true, status: true, metodo: true } }
      },
      orderBy: { dataHora: 'desc' }
    })

    res.json({ agendamentos: ehPaciente ? agendamentos.map(enderecoSoEmAberto) : agendamentos })
  } catch (err) {
    next(err)
  }
}

// ── PATCH /api/agendamentos/:id/cancelar ─────────────────────
// O paciente ou o profissional da consulta, enquanto ela está em aberto e ainda não começou.
// Depois do horário de início não se cancela mais: o profissional registra se o paciente
// compareceu ou faltou (rotas abaixo).
async function cancelar(req, res, next) {
  try {
    const { id } = req.params
    const usuario = req.user

    const agendamento = await prisma.agendamento.findUnique({
      where: { id },
      include: { paciente: true, profissional: true }
    })
    if (!agendamento) return res.status(404).json({ error: 'Agendamento não encontrado.' })

    // Só o próprio paciente ou profissional podem cancelar
    const autorizado =
      agendamento.paciente.usuarioId     === usuario.id ||
      agendamento.profissional.usuarioId === usuario.id

    if (!autorizado) return res.status(403).json({ error: 'Sem permissão para cancelar.' })

    const agora = new Date()
    const podeCancelar = SITUACOES_EM_ABERTO.includes(agendamento.status) && agendamento.dataHora > agora
    if (!podeCancelar) return res.status(400).json({ error: NAO_CANCELA })

    // A mesma regra vai na gravação: só antes do horário de início
    const atualizado = await mudarSituacao(id, 'CANCELADO', { gt: agora })
    if (!atualizado) return res.status(400).json({ error: NAO_CANCELA })

    res.json({ agendamento: atualizado })
  } catch (err) {
    next(err)
  }
}

// ── PATCH /api/agendamentos/:id/confirmar ────────────────────
// Só o profissional da consulta, enquanto ela está pendente e ainda não começou.
async function confirmar(req, res, next) {
  try {
    const agendamento = await prisma.agendamento.findUnique({
      where: { id: req.params.id },
      include: { profissional: true }
    })
    if (!agendamento) return res.status(404).json({ error: 'Agendamento não encontrado.' })
    if (agendamento.profissional.usuarioId !== req.user.id) {
      return res.status(403).json({ error: 'Sem permissão para alterar esta consulta.' })
    }
    const NAO_CONFIRMA = { error: 'Só dá para confirmar uma consulta pendente, antes do horário.' }
    const agora = new Date()
    if (agendamento.status !== 'PENDENTE' || agendamento.dataHora <= agora) return res.status(400).json(NAO_CONFIRMA)
    const atualizado = await mudarSituacaoComVinculo(agendamento, 'CONFIRMADO', { gt: agora }, ['PENDENTE'])
    if (!atualizado) return res.status(400).json(NAO_CONFIRMA)
    res.json({ agendamento: atualizado })
  } catch (err) {
    next(err)
  }
}

// ── PATCH /api/agendamentos/:id/realizar e /:id/falta ────────
// Só o profissional da consulta, depois do horário de início e com a consulta em aberto.
// "realizar" registra que o paciente compareceu (REALIZADO); "falta", que não compareceu (FALTOU).
// registrarPresenca('FALTOU') devolve a função da rota já pronta para gravar essa situação.
function registrarPresenca(novaSituacao) {
  return async function (req, res, next) {
    try {
      const { id } = req.params

      const agendamento = await prisma.agendamento.findUnique({
        where: { id },
        include: { profissional: true }
      })
      if (!agendamento) return res.status(404).json({ error: 'Agendamento não encontrado.' })

      if (agendamento.profissional.usuarioId !== req.user.id) {
        return res.status(403).json({ error: 'Sem permissão para alterar esta consulta.' })
      }
      if (!SITUACOES_EM_ABERTO.includes(agendamento.status)) {
        return res.status(400).json({ error: JA_REGISTRADA })
      }
      const agora = new Date()
      if (agendamento.dataHora > agora) {
        return res.status(400).json({ error: 'A consulta ainda não aconteceu.' })
      }

      // A mesma regra vai na gravação: só a partir do horário de início
      const atualizado = novaSituacao === 'REALIZADO'
        ? await mudarSituacaoComVinculo(agendamento, novaSituacao, { lte: agora })
        : await mudarSituacao(id, novaSituacao, { lte: agora })
      if (!atualizado) return res.status(400).json({ error: JA_REGISTRADA })

      res.json({ agendamento: atualizado })
    } catch (err) {
      next(err)
    }
  }
}

const realizar       = registrarPresenca('REALIZADO')
const registrarFalta = registrarPresenca('FALTOU')

module.exports = { horariosDisponiveis, criar, listar, cancelar, confirmar, realizar, registrarFalta }
