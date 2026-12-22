// backend/src/utils/vinculo.js
// Vínculo = o registro de que um profissional atende um paciente. Nasce de um ato do profissional: confirmar
// a consulta ou registrar que o paciente compareceu. Marcar consulta não cria: isso é ato do paciente.

const emVigor = (profissionalId, pacienteId, agora = new Date()) => ({
  profissionalId, pacienteId, inicioEm: { lte: agora }, OR: [{ fimEm: null }, { fimEm: { gt: agora } }]
})

const vinculoAtivo = (cliente, profissionalId, pacienteId) =>
  cliente.vinculo.findFirst({ where: emVigor(profissionalId, pacienteId), select: { id: true } })

// Chamar dentro de uma transação que já travou a linha do profissional: duas confirmações juntas não
// criam dois vínculos (o índice vinculos_em_aberto_key é a segunda trava).
async function garantirVinculo(tx, profissionalId, pacienteId) {
  if (await vinculoAtivo(tx, profissionalId, pacienteId)) return
  await tx.vinculo.create({ data: { profissionalId, pacienteId, inicioEm: new Date() } })
}

module.exports = { vinculoAtivo, garantirVinculo }
