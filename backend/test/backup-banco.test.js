// backend/test/backup-banco.test.js
// O backup de ponta a ponta no PostgreSQL de verdade (só roda em banco "_test"): copia o banco de teste,
// restaura num banco provisório e confere que a conferência acha o que estiver errado.
// O usuário do banco precisa poder criar bancos, e o pg_dump não pode ser mais antigo que o PostgreSQL.

const { exigirBancoDeTeste } = require('./helpers/ambiente')
exigirBancoDeTeste()

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { randomBytes, randomUUID } = require('node:crypto')
process.env.PRONTUARIO_KEY = randomBytes(32).toString('base64') // fictícia, só deste arquivo
const { fazerBackup, restaurar, apagarBanco, conferirRestaurado, consultar, NOME } = require('../scripts/lib/backup')
const { aadProntuario, cifrar } = require('../src/utils/crypto')

describe('Backup: ida e volta no banco', () => {
  const chave = randomBytes(32)
  const banco = `agendo_volta_${randomBytes(4).toString('hex')}_test`
  let pasta, feito
  // Os outros arquivos de teste gravam prontuários com chaves próprias: aqui só interessa o resto
  const semChave = lista => lista.filter(p => !p.includes('PRONTUARIO_KEY'))

  before(async () => {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'agendo-volta-'))
    feito = await fazerBackup(pasta, chave)
    await restaurar(feito.arquivo, chave, banco)
  })
  after(async () => {
    await apagarBanco(banco)
    fs.rmSync(pasta, { recursive: true, force: true })
  })

  test('sobra só o arquivo final, com o nome certo e as tabelas no resumo', () => {
    assert.deepEqual(fs.readdirSync(pasta), [path.basename(feito.arquivo)])
    assert.match(path.basename(feito.arquivo), NOME)
    for (const t of ['usuarios', 'prontuarios', 'logs_acesso_prontuario', 'consentimentos']) assert.ok(t in feito.resumo.linhas, t)
  })

  test('volta com as mesmas linhas, os gatilhos e a trava de marcação dupla', async () => {
    assert.deepEqual(semChave((await conferirRestaurado(banco, feito.resumo)).problemas), [])
    assert.equal(await consultar("SELECT count(*) FROM pg_indexes WHERE indexname IN ('agendamentos_horario_em_aberto_key', 'vinculos_em_aberto_key')", banco), '2')
  })

  test('não restaura por cima de um banco que existe', async () => {
    await assert.rejects(restaurar(feito.arquivo, chave, banco), /createdb falhou/)
    assert.deepEqual(semChave((await conferirRestaurado(banco, feito.resumo)).problemas), [])
  })

  test('a conferência acusa linha faltando, gatilho desligado e chave do prontuário trocada', async () => {
    const errado = { linhas: { ...feito.resumo.linhas, usuarios: feito.resumo.linhas.usuarios + 1 } }
    assert.match((await conferirRestaurado(banco, errado)).problemas.join(), /usuarios: \d+ linhas no backup/)

    // Um prontuário fictício, só no banco provisório (sem as ligações com as outras tabelas)
    const [id, prontuario] = [randomUUID(), randomUUID()]
    const c = cifrar('texto fictício', aadProntuario(prontuario, 1))
    const hex = b => `'\\x${Buffer.from(b).toString('hex')}'`
    await consultar(`DO $$ DECLARE r record; BEGIN FOR r IN SELECT conname FROM pg_constraint WHERE conrelid = 'prontuario_versoes'::regclass AND contype = 'f'
      LOOP EXECUTE format('ALTER TABLE prontuario_versoes DROP CONSTRAINT %I', r.conname); END LOOP; END $$`, banco)
    await consultar(`INSERT INTO prontuario_versoes (id, prontuario_id, numero, conteudo_cifrado, iv, auth_tag, chave_id, autor_id, criado_em)
      VALUES ('${id}', '${prontuario}', 1, ${hex(c.conteudoCifrado)}, ${hex(c.iv)}, ${hex(c.authTag)}, ${c.chaveId ?? 1}, '${id}', '2999-01-01')`, banco)
    const resumo = { linhas: { ...feito.resumo.linhas, prontuario_versoes: feito.resumo.linhas.prontuario_versoes + 1 } }
    assert.deepEqual(await conferirRestaurado(banco, resumo), { problemas: [], comProntuario: true })
    const certa = process.env.PRONTUARIO_KEY
    process.env.PRONTUARIO_KEY = randomBytes(32).toString('base64')
    try { assert.match((await conferirRestaurado(banco, resumo)).problemas.join(), /PRONTUARIO_KEY atual não abre/) } finally { process.env.PRONTUARIO_KEY = certa }

    await consultar('ALTER TABLE logs_acesso_prontuario DISABLE TRIGGER USER', banco)
    assert.match((await conferirRestaurado(banco, resumo)).problemas.join(), /faltam gatilhos/)
  })
})
