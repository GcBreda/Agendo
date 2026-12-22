// backend/test/backup.test.js
// Backup cifrado (22/12): o arquivo, a chave e o prazo das cópias. A ida e a volta no banco: backup-banco.test.js.

const { test, describe, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { randomBytes } = require('node:crypto')
const { Readable, Writable } = require('node:stream')
const { execFileSync, spawnSync } = require('node:child_process')
const { chaveDoBackup, gravarCifrado, lerCifrado, restaurar, quaisApagar, limparVencidos } = require('../scripts/lib/backup')

const SCRIPTS = path.join(__dirname, '..', 'scripts')
const resumo = { feitoEm: '2026-12-22T12:00:00.000Z', linhas: { usuarios: 3 } }
const conteudo = Buffer.concat([Buffer.from('Nome Fictício, fulano@exemplo.test'), randomBytes(200_000)])

describe('Backup cifrado', () => {
  let pasta, arquivo, chave
  beforeEach(async () => {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agendo-backup-'))
    arquivo = path.join(pasta, 'a.bak')
    chave = randomBytes(32)
    await gravarCifrado(arquivo, chave, resumo, Readable.from([conteudo.subarray(0, 10), conteudo.subarray(10)]))
  })
  afterEach(() => fs.rmSync(pasta, { recursive: true, force: true }))

  test('volta igual, e nada do conteúdo ou do resumo aparece no arquivo', async () => {
    const partes = []
    const lido = await lerCifrado(arquivo, chave, new Writable({ write(p, _, ok) { partes.push(p); ok() } }))
    assert.deepEqual(lido, resumo)
    assert.ok(Buffer.concat(partes).equals(conteudo))
    const bruto = fs.readFileSync(arquivo)
    for (const texto of ['Nome Fict', 'exemplo.test', 'usuarios', 'feitoEm']) assert.equal(bruto.indexOf(texto), -1, texto)
  })

  test('não abre com outra chave, com um byte mudado ou cortado', async () => {
    const recusa = { message: /não abre/ }
    await assert.rejects(lerCifrado(arquivo, randomBytes(32)), recusa)
    const bom = fs.readFileSync(arquivo)
    for (const onde of [10, 100, bom.length - 1]) { // IV, conteúdo e lacre
      const ruim = Buffer.from(bom)
      ruim[onde] ^= 1
      fs.writeFileSync(arquivo, ruim)
      await assert.rejects(lerCifrado(arquivo, chave), recusa, `byte ${onde}`)
    }
    for (const tamanho of [bom.length - 1, 1000, 5, 0]) {
      fs.writeFileSync(arquivo, bom.subarray(0, tamanho))
      await assert.rejects(lerCifrado(arquivo, chave), recusa, `${tamanho} bytes`)
    }
    fs.writeFileSync(arquivo, randomBytes(500))
    await assert.rejects(lerCifrado(arquivo, chave), { message: /não é um backup/ })
  })

  test('não grava por cima de um arquivo que existe', async () => {
    await assert.rejects(gravarCifrado(arquivo, chave, resumo, Readable.from([conteudo])), { code: 'EEXIST' })
    assert.deepEqual(await lerCifrado(arquivo, chave), resumo)
  })

  test('restaurar recusa nome de banco fora do padrão, antes de tocar no banco', async () => {
    for (const nome of ['', 'a', 'agendo-db', 'x"; DROP DATABASE agendo_db', '--help', 'Agendo'])
      await assert.rejects(restaurar(arquivo, chave, nome), { message: /Nome do banco/ }, nome)
  })
})

describe('Chave do backup', () => {
  const antes = { ...process.env }
  afterEach(() => { for (const n of ['BACKUP_KEY', 'PRONTUARIO_KEY']) antes[n] === undefined ? delete process.env[n] : (process.env[n] = antes[n]) })

  test('é obrigatória, tem 32 bytes e não pode ser a do prontuário', () => {
    delete process.env.BACKUP_KEY
    assert.throws(chaveDoBackup, /BACKUP_KEY ausente/)
    process.env.BACKUP_KEY = randomBytes(16).toString('base64')
    assert.throws(chaveDoBackup, /BACKUP_KEY ausente ou inválida/)
    process.env.BACKUP_KEY = process.env.PRONTUARIO_KEY = randomBytes(32).toString('base64')
    assert.throws(chaveDoBackup, /diferente da PRONTUARIO_KEY/)
    process.env.BACKUP_KEY = randomBytes(32).toString('base64')
    assert.equal(chaveDoBackup().length, 32)
  })

  test('o gerador preenche a linha vazia, não mostra a chave e não troca uma que existe', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agendo-chave-'))
    try {
      const env = path.join(pasta, '.env')
      fs.writeFileSync(env, 'PORT=3001\nBACKUP_KEY=""\nFIM=1\n')
      const gerar = () => execFileSync(process.execPath, [path.join(SCRIPTS, 'gerar-chave-backup.js'), env], { encoding: 'utf8' })
      const saida = gerar()
      const texto = fs.readFileSync(env, 'utf8')
      const valor = texto.match(/^PORT=3001\nBACKUP_KEY="([^"]+)"\nFIM=1\n$/)[1]
      assert.equal(Buffer.from(valor, 'base64').length, 32)
      assert.ok(!saida.includes(valor))
      assert.match(gerar(), /nada foi alterado/)
      assert.equal(fs.readFileSync(env, 'utf8'), texto)
    } finally { fs.rmSync(pasta, { recursive: true, force: true }) }
  })
})

describe('Prazo das cópias', () => {
  const nome = (dia, hora = '030000') => `agendo-${dia}-${hora}.bak`
  const dias = n => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10))

  test('depois de dois anos, ficam 30 diárias e 12 mensais', () => {
    const todos = dias(730).map(d => nome(d))
    const sai = new Set(quaisApagar(todos))
    const ficam = todos.filter(n => !sai.has(n))
    assert.deepEqual(ficam.slice(-30), todos.slice(-30))
    // As mensais são o dia 1º de cada mês de 2026; os 30 dias vão de 2 a 31 de dezembro
    assert.equal(ficam.length, 42)
    assert.equal(ficam[0], nome('2026-01-01'))
  })

  test('apagar todo dia dá o mesmo resultado que apagar de uma vez', () => {
    let pasta = []
    for (const d of dias(500)) { pasta.push(nome(d)); const sai = quaisApagar(pasta); pasta = pasta.filter(n => !sai.includes(n)) }
    const sai = quaisApagar(dias(500).map(d => nome(d)))
    assert.deepEqual(pasta, dias(500).map(d => nome(d)).filter(n => !sai.includes(n)))
  })

  test('arquivo que não é backup nunca sai da pasta', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agendo-prazo-'))
    try {
      const outros = ['foto.jpg', 'agendo.bak', 'agendo-2020-01-01.bak', 'copia de agendo-2020-01-01-030000.bak', `${nome('2020-01-01')}.parcial`]
      for (const n of [...outros, ...dias(100).map(d => nome(d))]) fs.writeFileSync(path.join(pasta, n), '')
      assert.ok(limparVencidos(pasta) > 0)
      for (const n of outros) assert.ok(fs.existsSync(path.join(pasta, n)), n)
    } finally { fs.rmSync(pasta, { recursive: true, force: true }) }
  })
})

describe('npm run backup quando algo falha', () => {
  test('sai com erro, não deixa arquivo e não mostra a senha do banco', () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agendo-falha-'))
    try {
      // Porta 1: ninguém atende. As variáveis já definidas têm prioridade sobre o .env
      const env = { ...process.env, NODE_OPTIONS: '', DATABASE_URL: 'postgresql://ninguem:senha-ficticia@127.0.0.1:1/nada', BACKUP_KEY: randomBytes(32).toString('base64'), PRONTUARIO_KEY: '', BACKUP_DIR: pasta, BACKUP_DIR_COPIA: '' }
      const r = spawnSync(process.execPath, [path.join(SCRIPTS, 'backup.js')], { env, encoding: 'utf8' })
      assert.equal(r.status, 1)
      assert.match(r.stderr, /BACKUP NÃO CONCLUÍDO/)
      assert.ok(!(r.stdout + r.stderr).includes('senha-ficticia'))
      assert.deepEqual(fs.readdirSync(pasta), [])
    } finally { fs.rmSync(pasta, { recursive: true, force: true }) }
  })
})
