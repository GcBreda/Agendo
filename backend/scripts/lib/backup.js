// backend/scripts/lib/backup.js
// Backup cifrado do banco (22/12): as peças que backup.js, testar-backup.js e restaurar-backup.js usam.
//
// O arquivo: "AGENDOBK" + versão | IV (12 bytes) | conteúdo cifrado (AES-256-GCM) | lacre (16 bytes).
// Dentro do conteúdo: o tamanho do resumo, o resumo (data e linhas de cada tabela) e o pg_dump.
// Nada passa pelo disco sem cifra: o pg_dump sai direto para a cifragem, e a volta entra direto no pg_restore.
// Nenhuma mensagem daqui mostra a chave, a senha do banco ou dados das tabelas.

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawn } = require('node:child_process')
const { Transform, Writable } = require('node:stream')
const { pipeline } = require('node:stream/promises')

const MARCA = Buffer.from('AGENDOBK\x01', 'latin1')
const IV = 12, LACRE = 16
const COMECO = MARCA.length + IV
const NOME = /^agendo-(\d{4})-(\d{2})-(\d{2})-\d{6}\.bak$/

// ── Configuração ─────────────────────────────────────────────
function chaveDoBackup() {
  const { BACKUP_KEY, PRONTUARIO_KEY } = process.env
  const chave = BACKUP_KEY ? Buffer.from(BACKUP_KEY, 'base64') : null
  if (!chave || chave.length !== 32) throw new Error('BACKUP_KEY ausente ou inválida. Rode: node scripts/gerar-chave-backup.js')
  // Com a mesma chave, quem abrisse um backup leria também os prontuários dentro dele
  if (BACKUP_KEY === PRONTUARIO_KEY) throw new Error('A BACKUP_KEY precisa ser diferente da PRONTUARIO_KEY.')
  return chave
}

function pastaDoBackup() {
  const pasta = process.env.BACKUP_DIR
  if (!pasta) throw new Error('BACKUP_DIR não definida: a pasta onde os backups ficam.')
  if (!fs.existsSync(pasta)) throw new Error('A pasta do BACKUP_DIR não existe ou o disco não está ligado.')
  return pasta
}

// A senha do banco vai por variável de ambiente, e não na linha de comando, que outros programas veem
function ambienteDoBanco(banco) {
  let url
  try { url = new URL(process.env.DATABASE_URL) } catch { throw new Error('DATABASE_URL ausente ou inválida.') }
  const ssl = url.searchParams.get('sslmode')
  return {
    ...process.env, PGHOST: decodeURIComponent(url.hostname), PGPORT: url.port || '5432', PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: banco || decodeURIComponent(url.pathname.slice(1)),
    PGCLIENTENCODING: 'UTF8', PGCONNECT_TIMEOUT: '15', ...(ssl && { PGSSLMODE: ssl })
  }
}

// No Windows, o instalador do PostgreSQL não põe os programas no PATH: procura a versão mais nova
function programa(nome) {
  if (process.env.PG_BIN) return path.join(process.env.PG_BIN, nome)
  if (process.platform === 'win32') {
    const raiz = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'PostgreSQL')
    const versoes = fs.existsSync(raiz) ? fs.readdirSync(raiz).filter(v => /^\d+$/.test(v)).sort((a, b) => b - a) : []
    for (const v of versoes) {
      const exe = path.join(raiz, v, 'bin', `${nome}.exe`)
      if (fs.existsSync(exe)) return exe
    }
  }
  return nome
}

// ── Programas do PostgreSQL ──────────────────────────────────
// fim: espera o programa terminar e falha se o código não for 0. O texto de erro do PostgreSQL pode citar
// dados das linhas, então só a primeira linha vai na mensagem, e só dos programas que não leem linhas.
function abrirPrograma(nome, args, banco, stdio) {
  // --no-password: sem a senha certa, falha na hora, em vez de esperar alguém digitar
  const filho = spawn(programa(nome), ['--no-password', ...args], { env: ambienteDoBanco(banco), stdio, windowsHide: true })
  let erro = ''
  filho.stderr.on('data', d => { if (erro.length < 2000) erro += d })
  const fim = new Promise((ok, falhou) => {
    filho.on('error', e => falhou(new Error(e.code === 'ENOENT' ? `Não achei o ${nome}. Defina PG_BIN com a pasta bin do PostgreSQL.` : `${nome}: ${e.code}`)))
    filho.on('close', codigo => (codigo === 0 ? ok() : falhou(new Error(`${nome} falhou (código ${codigo}).${nome === 'pg_restore' ? '' : ' ' + erro.split('\n')[0]}`))))
  })
  fim.catch(() => {}) // quem espera o fim recebe o erro; sem isto, o Node derrubaria o processo antes
  return { filho, fim }
}

async function rodar(nome, args, banco) {
  const { filho, fim } = abrirPrograma(nome, args, banco, ['ignore', 'pipe', 'pipe'])
  let saida = ''
  filho.stdout.on('data', d => { saida += d })
  await fim
  return saida.trim()
}

const consultar = (sql, banco) => rodar('psql', ['-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', '-c', sql], banco)

// Quantas linhas cada tabela tem. O format(%I) do próprio PostgreSQL monta os nomes, com aspas.
const SQL_LINHAS = `SELECT coalesce(json_object_agg(tablename, (xpath('/row/n/text()',
  query_to_xml(format('SELECT count(*) AS n FROM public.%I', tablename), false, true, '')))[1]::text::bigint ORDER BY tablename), '{}')
  FROM pg_tables WHERE schemaname = 'public'`.replace(/\s+/g, ' ')

// ── Cifrar e abrir ───────────────────────────────────────────
// Grava o arquivo cifrado. origem: o pg_dump (stream). Só devolve depois de tudo estar no disco.
async function gravarCifrado(arquivo, chave, resumo, origem) {
  const iv = crypto.randomBytes(IV)
  const cifra = crypto.createCipheriv('aes-256-gcm', chave, iv, { authTagLength: LACRE })
  cifra.setAAD(MARCA)
  const json = Buffer.from(JSON.stringify(resumo))
  const tamanho = Buffer.alloc(4)
  tamanho.writeUInt32BE(json.length)
  let primeiro = true
  const comResumo = new Transform({
    transform(pedaco, _, pronto) {
      if (primeiro) { primeiro = false; this.push(Buffer.concat([tamanho, json])) }
      pronto(null, pedaco)
    }
  })
  let abriu = false
  const moldura = new Transform({
    transform(pedaco, _, pronto) {
      if (!abriu) { abriu = true; this.push(Buffer.concat([MARCA, iv])) }
      pronto(null, pedaco)
    },
    flush(pronto) { this.push(cifra.getAuthTag()); pronto() }
  })
  await pipeline(origem, comResumo, cifra, moldura, fs.createWriteStream(arquivo, { flags: 'wx', mode: 0o600, flush: true }))
}

// Lê o arquivo uma vez, mandando o pg_dump para "destino" (ou para lugar nenhum), e devolve o resumo.
// No GCM, o lacre só é conferido no fim: por isso abrirConferido lê duas vezes, a primeira só para conferir.
async function lerCifrado(arquivo, chave, destino) {
  const { size } = fs.statSync(arquivo)
  const erro = new Error('O arquivo não abre: está incompleto, foi alterado ou a BACKUP_KEY é outra.')
  if (size < COMECO + LACRE) throw erro
  const fd = fs.openSync(arquivo, 'r')
  const cabeca = Buffer.alloc(COMECO), lacre = Buffer.alloc(LACRE)
  try {
    fs.readSync(fd, cabeca, 0, COMECO, 0)
    fs.readSync(fd, lacre, 0, LACRE, size - LACRE)
  } finally { fs.closeSync(fd) }
  if (!cabeca.subarray(0, MARCA.length).equals(MARCA)) throw new Error('Este arquivo não é um backup do Agendô.')

  const decifra = crypto.createDecipheriv('aes-256-gcm', chave, cabeca.subarray(MARCA.length), { authTagLength: LACRE })
  decifra.setAAD(MARCA)
  decifra.setAuthTag(lacre)
  let inicio = Buffer.alloc(0), json = null
  const semResumo = new Transform({
    transform(pedaco, _, pronto) {
      if (json) return pronto(null, pedaco)
      inicio = Buffer.concat([inicio, pedaco])
      if (inicio.length < 4) return pronto()
      const n = inicio.readUInt32BE(0)
      if (n > 1e6) return pronto(erro)
      if (inicio.length < 4 + n) return pronto()
      json = inicio.subarray(4, 4 + n)
      pronto(null, inicio.subarray(4 + n))
    }
  })
  const lugarNenhum = new Writable({ write: (_, __, pronto) => pronto() })
  try {
    await pipeline(fs.createReadStream(arquivo, { start: COMECO, end: size - LACRE - 1 }), decifra, semResumo, destino || lugarNenhum)
  } catch (e) {
    throw destino && e.code === 'EPIPE' ? e : erro
  }
  return JSON.parse(json.toString())
}

// ── Fazer, restaurar e testar ────────────────────────────────
// O resumo e o pg_dump olham a mesma "foto" do banco: uma transação exporta o snapshot e fica aberta até o
// fim. Assim a conta de linhas bate certo, mesmo com o sistema em uso.
async function fazerBackup(pasta, chave, agora = new Date()) {
  const nome = `agendo-${agora.toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '')}.bak`
  const final = path.join(pasta, nome), parcial = `${final}.parcial`
  const { filho, fim } = abrirPrograma('psql', ['-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1'], null, ['pipe', 'pipe', 'pipe'])
  filho.stdin.on('error', () => {}) // se o psql cair, o erro que importa é o do "fim"
  try {
    const linhas = new Promise(ok => {
      let texto = ''
      filho.stdout.on('data', d => { texto += d; if (texto.split('\n').length > 2) ok(texto.split('\n')) })
    })
    filho.stdin.write(`BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\nSELECT pg_export_snapshot();\n${SQL_LINHAS};\n`)
    const [foto, contagem] = await Promise.race([linhas, fim.then(() => { throw new Error('O psql terminou antes da hora.') })])
    const dump = abrirPrograma('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', '--schema=public', `--snapshot=${foto.trim()}`], null, ['ignore', 'pipe', 'pipe'])
    const resumo = { feitoEm: agora.toISOString(), linhas: JSON.parse(contagem) }
    // Os dois: se o pg_dump falhar no meio, o arquivo fecharia "certo", mas pela metade
    // E espera os dois acabarem: no Windows, um arquivo ainda aberto não pode ser apagado
    const [doDump, daGravacao] = await Promise.allSettled([dump.fim, gravarCifrado(parcial, chave, resumo, dump.filho.stdout)])
    if (daGravacao.status === 'rejected') throw daGravacao.reason
    if (doDump.status === 'rejected') throw doDump.reason
    await lerCifrado(parcial, chave) // relê do disco: só vira backup o que abre
    fs.renameSync(parcial, final)
    return { arquivo: final, resumo, bytes: fs.statSync(final).size }
  } catch (e) {
    fs.rmSync(parcial, { force: true })
    throw e
  } finally {
    filho.stdin.end('COMMIT;\n')
    await fim.catch(() => {})
  }
}

// Restaura num banco NOVO, criado aqui. Nunca por cima de um que existe: o createdb recusa.
async function restaurar(arquivo, chave, banco) {
  if (!/^[a-z][a-z0-9_]{2,50}$/.test(banco)) throw new Error('Nome do banco: letras minúsculas, números e _, começando por letra.')
  const resumo = await lerCifrado(arquivo, chave) // confere o lacre antes de mandar qualquer byte ao banco
  await rodar('createdb', ['--template=template0', '--encoding=UTF8', banco], 'postgres')
  try {
    // Todo banco já nasce com o schema public: sai para o do backup entrar
    await consultar('DROP SCHEMA public', banco)
    const { filho, fim } = abrirPrograma('pg_restore', ['--no-owner', '--no-privileges', '--exit-on-error', '--single-transaction', `--dbname=${banco}`], banco, ['pipe', 'ignore', 'pipe'])
    await Promise.all([fim, lerCifrado(arquivo, chave, filho.stdin)])
  } catch (e) {
    await apagarBanco(banco)
    throw e
  }
  return resumo
}
const apagarBanco = banco => rodar('dropdb', ['--if-exists', banco], 'postgres')

// Os problemas de um banco restaurado (lista vazia = tudo certo)
async function conferirRestaurado(banco, resumo) {
  const problemas = []
  const linhas = JSON.parse(await consultar(SQL_LINHAS, banco))
  for (const tabela of new Set([...Object.keys(linhas), ...Object.keys(resumo.linhas)])) {
    if (linhas[tabela] !== resumo.linhas[tabela]) problemas.push(`${tabela}: ${resumo.linhas[tabela] ?? 'nenhuma'} linhas no backup, ${linhas[tabela] ?? 'nenhuma'} restauradas`)
  }
  const gatilhos = Number(await consultar(`SELECT count(DISTINCT c.relname) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
    WHERE NOT t.tgisinternal AND t.tgenabled = 'O' AND c.relname IN ('prontuario_versoes', 'prontuarios', 'anotacoes_pessoais', 'consentimentos', 'logs_acesso_prontuario')`, banco))
  if (gatilhos !== 5) problemas.push('faltam gatilhos que protegem o histórico do prontuário')

  // A PRONTUARIO_KEY não está no backup: conferir aqui se a de hoje ainda abre o que foi guardado
  const { aadProntuario, decifrar } = require('../../src/utils/crypto')
  const versao = await consultar(`SELECT json_build_object('p', prontuario_id, 'n', numero, 'c', encode(conteudo_cifrado, 'hex'), 'i', encode(iv, 'hex'),
    't', encode(auth_tag, 'hex'), 'k', chave_id) FROM prontuario_versoes ORDER BY criado_em DESC LIMIT 1`, banco)
  if (versao) {
    const { p, n, c, i, t, k } = JSON.parse(versao)
    const b = h => Buffer.from(h, 'hex')
    try { decifrar({ conteudoCifrado: b(c), iv: b(i), authTag: b(t), chaveId: k }, aadProntuario(p, n)) } catch { problemas.push('a PRONTUARIO_KEY atual não abre o prontuário mais recente do backup') }
  }
  return { problemas, comProntuario: Boolean(versao) }
}

// ── Prazo das cópias ─────────────────────────────────────────
// Ficam: a última cópia de cada um dos 30 dias mais recentes e a primeira de cada um dos 12 meses mais
// recentes. Só entram arquivos com o nome exato dos backups: o resto da pasta nunca é tocado.
function quaisApagar(nomes, { dias = 30, meses = 12 } = {}) {
  const backups = nomes.filter(n => NOME.test(n)).sort()
  const porDia = new Map(), porMes = new Map()
  for (const n of backups) {
    const [, a, m, d] = NOME.exec(n)
    porDia.set(`${a}-${m}-${d}`, n)
    if (!porMes.has(`${a}-${m}`)) porMes.set(`${a}-${m}`, n)
  }
  const ficam = new Set([...[...porDia.values()].slice(-dias), ...[...porMes.values()].slice(-meses)])
  return backups.filter(n => !ficam.has(n))
}
function limparVencidos(pasta) {
  const vencidos = quaisApagar(fs.readdirSync(pasta))
  for (const n of vencidos) fs.rmSync(path.join(pasta, n))
  return vencidos.length
}
const ultimoBackup = pasta => fs.readdirSync(pasta).filter(n => NOME.test(n)).sort().at(-1)

module.exports = { NOME, chaveDoBackup, pastaDoBackup, gravarCifrado, lerCifrado, fazerBackup, restaurar, apagarBanco, conferirRestaurado, quaisApagar, limparVencidos, ultimoBackup, consultar }
