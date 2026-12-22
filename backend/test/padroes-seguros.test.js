// backend/test/padroes-seguros.test.js
// Teste-guarda: procura no código padrões que já causaram falha de segurança neste projeto.
// Roda junto com o "npm test" e no CI, então o erro é barrado antes de juntar o código.
//
// "?." dentro de um filtro do Prisma (where). Se o registro não existir, o valor vira undefined,
// o Prisma IGNORA o filtro e a consulta pega todas as linhas; num deleteMany, apagaria todas.
// Foi o caso de GET /api/pagamentos, que devolvia os pagamentos de todos os pacientes.
// O certo: buscar o registro, responder 403/404 se ele não existir e só então filtrar (regra no CLAUDE.md).

const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const assert = require('node:assert/strict')

const PASTA_SRC = path.join(__dirname, '../src')

function arquivosJs(pasta) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap(item => {
    const caminho = path.join(pasta, item.name)
    if (item.isDirectory()) return item.name === 'node_modules' ? [] : arquivosJs(caminho)
    return item.name.endsWith('.js') ? [caminho] : []
  })
}

// Cada bloco "where: { ... }" (com as chaves de dentro) e a linha em que ele começa
function blocosWhere(codigo) {
  const blocos = []
  const inicio = /\bwhere\s*:\s*\{/g
  let achado
  while ((achado = inicio.exec(codigo))) {
    let i = achado.index + achado[0].length
    for (let nivel = 1; i < codigo.length && nivel > 0; i++) {
      if (codigo[i] === '{') nivel++
      else if (codigo[i] === '}') nivel--
    }
    blocos.push({ texto: codigo.slice(achado.index, i), linha: codigo.slice(0, achado.index).split('\n').length })
  }
  return blocos
}

const usaInterrogacaoPonto = texto => texto.includes('?.')

test('o próprio teste-guarda reconhece o padrão perigoso (em uma ou em várias linhas)', () => {
  const umaLinha = blocosWhere('prisma.pagamento.findMany({ where: { pacienteId: paciente?.id } })')
  const variasLinhas = blocosWhere('prisma.x.deleteMany({\n  where: {\n    dono: { id: usuario?.id }\n  }\n})')
  const seguro = blocosWhere('prisma.pagamento.findMany({ where: { pacienteId: paciente.id } })')
  assert.equal(usaInterrogacaoPonto(umaLinha[0].texto), true)
  assert.equal(usaInterrogacaoPonto(variasLinhas[0].texto), true)
  assert.equal(usaInterrogacaoPonto(seguro[0].texto), false)
})

test('nenhum filtro do Prisma (where) usa "?." em backend/src', () => {
  const problemas = []
  for (const arquivo of arquivosJs(PASTA_SRC)) {
    const codigo = fs.readFileSync(arquivo, 'utf8')
    for (const { texto, linha } of blocosWhere(codigo)) {
      if (usaInterrogacaoPonto(texto)) {
        problemas.push(`${path.relative(path.join(__dirname, '..'), arquivo)}:${linha}  ${texto.replace(/\s+/g, ' ').slice(0, 90)}`)
      }
    }
  }
  assert.deepEqual(problemas, [],
    'Filtro com "?." pode virar undefined e o Prisma ignora o filtro. Busque o registro, responda 403/404 se ' +
    'ele não existir e só então filtre (regra em CLAUDE.md, "Regras de segurança no código").')
})

// Log com dado pessoal. "Logs da aplicação nunca contêm ... senha, token ou documento de paciente" (CLAUDE.md).
// Já aconteceu: console.error('[Erro]', err.message) escrevia o e-mail, o CPF e o hash da senha que vinham
// na mensagem do Prisma; recuperar senha escrevia o e-mail e um código; o lembrete, o e-mail do paciente.
// O certo: registrar o erro com resumoDoErro (src/utils/log.js) e identificar a pessoa pelo id, nunca pelo dado.
// Desde o Dia 20, o log passa por registrar.info e registrar.erro (src/utils/log.js): a regra vale para os dois.
const LOG_PERIGOSO = /(console\.(log|error|warn|info)|registrar\.(info|erro))\([^)]*(err\.message|\$\{[^}]*(email|cpf|senha|telefone|token|otp)[^}]*\})/i

test('o próprio teste-guarda reconhece log com dado pessoal', () => {
  assert.equal(LOG_PERIGOSO.test("console.error('[Erro]', err.message)"), true)
  assert.equal(LOG_PERIGOSO.test('console.log(`[DEV] OTP para ${email}: ${otp}`)'), true)
  assert.equal(LOG_PERIGOSO.test('console.log(`[Job] Enviando ${tipo} para ${emailPaciente}`)'), true)
  assert.equal(LOG_PERIGOSO.test('console.error(`[Erro] ${req.method} ${caminho} → ${resumoDoErro(err)}`)'), false)
  assert.equal(LOG_PERIGOSO.test('console.log(`[Lembrete simulado] ${tipo} da consulta ${agendamento.id}`)'), false)
  assert.equal(LOG_PERIGOSO.test('registrar.erro(`[Erro] ${err.message}`)'), true)
  assert.equal(LOG_PERIGOSO.test('registrar.info(`Código para ${usuario.email}`)'), true)
  assert.equal(LOG_PERIGOSO.test('registrar.erro(`[Erro] ${req.method} ${caminho} → ${resumoDoErro(err)}`)'), false)
})

// Fora da regra: os scripts de seed (src/prisma/seed*.js). Eles não fazem parte do servidor: rodam no
// terminal de quem desenvolve e mostram os logins fictícios que acabaram de criar.
const ehSeed = arquivo => /[\\/]prisma[\\/]seed[^\\/]*\.js$/.test(arquivo)

test('nenhum log de backend/src escreve err.message, e-mail, CPF, senha, telefone, token ou código', () => {
  const problemas = []
  for (const arquivo of arquivosJs(PASTA_SRC).filter(a => !ehSeed(a))) {
    fs.readFileSync(arquivo, 'utf8').split('\n').forEach((linha, i) => {
      if (LOG_PERIGOSO.test(linha)) {
        problemas.push(`${path.relative(path.join(__dirname, '..'), arquivo)}:${i + 1}  ${linha.trim().slice(0, 90)}`)
      }
    })
  }
  assert.deepEqual(problemas, [],
    'Log com dado pessoal. Use resumoDoErro(err) de src/utils/log.js e identifique a pessoa pelo id ' +
    '(regra em CLAUDE.md, "Logs da aplicação nunca contêm...").')
})

// Trava contra marcação dupla no banco: o índice parcial agendamentos_horario_em_aberto_key
// (migration 20261209003000_trava_marcacao_dupla). O Prisma 5 não descreve índice com WHERE no
// schema.prisma; por isso, ao gerar uma migration nova, ele pode escrever um DROP INDEX desse índice.
// Regra (Dia 19, docs/migrations.md): uma migration só pode apagar o índice se o recriar, com a
// condição WHERE, mais adiante no mesmo arquivo. É o caso de mudar a lista de situações das consultas
// (o enum StatusAgendamento), que o PostgreSQL só aceita com o índice fora do caminho.
const PASTA_MIGRATIONS = path.join(__dirname, '../src/prisma/migrations')
const INDICE_DA_TRAVA = 'agendamentos_horario_em_aberto_key'
// Em ordem de nome, que é a ordem em que o Prisma aplica (o nome começa pela data)
const migrations = () => fs.readdirSync(PASTA_MIGRATIONS, { withFileTypes: true })
  .filter(item => item.isDirectory())
  .map(item => ({ nome: item.name, sql: fs.readFileSync(path.join(PASTA_MIGRATIONS, item.name, 'migration.sql'), 'utf8') }))
  .sort((a, b) => a.nome.localeCompare(b.nome))
// O SQL sem os comentários (linhas com --), para o aviso dentro da própria migration não contar
const semComentarios = sql => sql.split('\n').filter(linha => !linha.trim().startsWith('--')).join('\n')

// O que cada comando de uma migration faz com o índice da trava, na ordem em que aparece
function passosDaTrava(sql, indice) {
  const apaga = new RegExp(`\\bDROP\\s+INDEX\\b[^;]*\\b${indice}\\b`, 'i')
  const cria = new RegExp(`\\bCREATE\\s+UNIQUE\\s+INDEX\\s+(IF\\s+NOT\\s+EXISTS\\s+)?"?${indice}"?`, 'i')
  return semComentarios(sql).split(';').flatMap(comando => {
    if (apaga.test(comando)) return ['apaga']
    if (cria.test(comando)) return [/\bWHERE\b/i.test(comando) ? 'cria' : 'cria-sem-condicao']
    return []
  })
}

// Passa pelas migrations em ordem e devolve os problemas (lista vazia: a trava está certa)
function problemasDaTrava(lista, indice = INDICE_DA_TRAVA) {
  const problemas = []
  let criada = false
  for (const { nome, sql } of lista) {
    const passos = passosDaTrava(sql, indice)
    for (const passo of passos) {
      if (passo === 'cria-sem-condicao') problemas.push(`${nome}: cria o índice sem a condição WHERE`)
      criada = passo === 'cria'
    }
    if (passos.includes('apaga') && !criada) {
      problemas.push(`${nome}: apaga o índice e não cria de novo. O Prisma 5 gera esse DROP INDEX sozinho: ` +
        'apague a linha do migration.sql antes de aplicar (veja docs/migrations.md).')
    }
  }
  if (!criada) problemas.push('depois da última migration, a trava não está criada')
  return problemas
}

test('a trava contra marcação dupla continua criada, e nenhuma migration a apaga sem recriar', () => {
  assert.deepEqual(problemasDaTrava(migrations()), [])
})

test('o índice de um só vínculo em aberto por par segue a mesma regra (22/12)', () => {
  assert.deepEqual(problemasDaTrava(migrations(), 'vinculos_em_aberto_key'), [])
})

// O guarda testado com exemplos (SQL fictício, nada é aplicado)
const CRIA = `CREATE UNIQUE INDEX "${INDICE_DA_TRAVA}" ON "agendamentos"("profissional_id", "data_hora")\n  WHERE "status" IN ('PENDENTE', 'CONFIRMADO');`
const APAGA = `-- DropIndex\nDROP INDEX "${INDICE_DA_TRAVA}";`
const comATrava = { nome: '20261209003000_trava_marcacao_dupla', sql: CRIA }

test('guarda: só apagar a trava (o que o Prisma gera sozinho) é barrado', () => {
  const problemas = problemasDaTrava([comATrava, { nome: '20270101000000_nova', sql: `${APAGA}\nALTER TABLE "x" ADD COLUMN "y" TEXT;` }])
  assert.equal(problemas.length, 2)
  assert.match(problemas[0], /20270101000000_nova: apaga o índice e não cria de novo/)
})

test('guarda: apagar e recriar com WHERE na mesma migration passa (mudar a lista de situações)', () => {
  const trocaDeSituacoes = `${APAGA}\nALTER TYPE "StatusAgendamento" RENAME TO "StatusAgendamento_old";\n${CRIA}`
  assert.deepEqual(problemasDaTrava([comATrava, { nome: '20270101000000_situacoes', sql: trocaDeSituacoes }]), [])
})

test('guarda: recriar sem a condição WHERE é barrado', () => {
  const semCondicao = `${APAGA}\nCREATE UNIQUE INDEX "${INDICE_DA_TRAVA}" ON "agendamentos"("profissional_id", "data_hora");`
  const problemas = problemasDaTrava([comATrava, { nome: '20270101000000_sem_where', sql: semCondicao }])
  assert.ok(problemas.some(p => p.includes('cria o índice sem a condição WHERE')))
})

test('guarda: criar e apagar na mesma migration deixa a trava fora, e é barrado', () => {
  const problemas = problemasDaTrava([comATrava, { nome: '20270101000000_desfaz', sql: `${CRIA}\n${APAGA}` }])
  assert.ok(problemas.length > 0)
})

test('guarda: o DROP INDEX dentro de um comentário não conta', () => {
  const comentario = `-- Se aparecer DROP INDEX "${INDICE_DA_TRAVA}", apague esta linha\nALTER TABLE "x" ADD COLUMN "y" TEXT;`
  assert.deepEqual(problemasDaTrava([comATrava, { nome: '20270101000000_comentario', sql: comentario }]), [])
})

// Ponto único de log (Dia 20, item 3 da revisão do PR #3): "console." só em src/utils/log.js, onde o
// registrar recusa tudo o que não é texto. Antes, um console.error(err) escreveria a mensagem inteira do
// Prisma, com e-mail, CPF e hash da senha, e o guarda acima não pegava. Os seeds ficam de fora.
const USO_DO_CONSOLE = /\bconsole\.(log|error|warn|info|debug|trace|dir|table)\b/
const ehOPontoDeLog = arquivo => /[\\/]utils[\\/]log\.js$/.test(arquivo)

test('o próprio teste-guarda reconhece uso do console', () => {
  assert.equal(USO_DO_CONSOLE.test('console.error(err)'), true)
  assert.equal(USO_DO_CONSOLE.test('  console.dir(req.body)'), true)
  assert.equal(USO_DO_CONSOLE.test("registrar.erro('[Erro] algo')"), false)
})

test('fora de src/utils/log.js (e dos seeds), ninguém escreve no console direto', () => {
  const problemas = []
  for (const arquivo of arquivosJs(PASTA_SRC).filter(a => !ehSeed(a) && !ehOPontoDeLog(a))) {
    fs.readFileSync(arquivo, 'utf8').split('\n').forEach((linha, i) => {
      if (USO_DO_CONSOLE.test(linha) && !linha.trim().startsWith('//')) {
        problemas.push(`${path.relative(path.join(__dirname, '..'), arquivo)}:${i + 1}  ${linha.trim().slice(0, 90)}`)
      }
    })
  }
  assert.deepEqual(problemas, [],
    'Log fora do ponto único. Use registrar.info(texto) ou registrar.erro(texto) de src/utils/log.js, ' +
    'com o erro resumido por resumoDoErro(err).')
})
