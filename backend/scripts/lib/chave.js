// backend/scripts/lib/chave.js
// Grava uma chave nova (32 bytes em base64) no .env, sem exibir. Devolve false se já houver uma.
const fs = require('node:fs')
const crypto = require('node:crypto')

function gravarChave(arquivo, nome) {
  const atual = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : ''
  if (new RegExp(`^\\s*${nome}\\s*=\\s*["']?[^"'\\s]+`, 'm').test(atual)) return false
  const linha = `${nome}="${crypto.randomBytes(32).toString('base64')}"`
  const vazia = new RegExp(`^[ \\t]*${nome}[ \\t]*=[ \\t]*(""|'')?[ \\t]*$`, 'm')
  if (vazia.test(atual)) fs.writeFileSync(arquivo, atual.replace(vazia, () => linha), 'utf8')
  else fs.appendFileSync(arquivo, `${atual && !atual.endsWith('\n') ? '\n' : ''}${linha}\n`, 'utf8')
  return true
}

module.exports = { gravarChave }
