// Testes do Material de apoio (Dia 22): o menu com 7 itens, os três conteúdos com o caminho de volta
// e os links externos só para os sites oficiais.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MATERIAIS, ROTA_MATERIAL, SITES_OFICIAIS } from './materialApoio.js'

const PASTA_SRC = fileURLToPath(new URL('../../', import.meta.url))
const ler = caminho => readFileSync(join(PASTA_SRC, caminho), 'utf8')

function arquivosJsx(pasta) {
  return readdirSync(pasta).flatMap(nome => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return arquivosJsx(caminho)
    return nome.endsWith('.jsx') ? [caminho] : []
  })
}

test('o menu do profissional tem 7 itens, com Material de apoio no lugar dos três conteúdos', () => {
  const layout = ler('components/layout/DashboardLayout.jsx')
  const menu = layout.slice(layout.indexOf('const navProfissional = ['), layout.indexOf(']', layout.indexOf('const navProfissional = [')) + 1)
  const itens = menu.match(/\{ path:/g) || []
  assert.equal(itens.length, 7, 'o menu do profissional precisa ter 7 itens')
  assert.match(menu, /path: ROTA_MATERIAL, label: 'Material de apoio'/)
  for (const nome of ['Código de Ética', 'DSM-5', 'Documentos CFP'])
    assert.ok(!menu.includes(`label: '${nome}'`), `${nome} saiu do menu: fica dentro de Material de apoio`)
  // Dentro de um dos três conteúdos, o item Material de apoio continua marcado
  assert.match(menu, /inclui: MATERIAIS\.map\(m => m\.rota\)/)
  assert.match(layout, /location\.pathname === path \|\| inclui\.includes\(location\.pathname\)/)
})

test('a página Material de apoio e os três conteúdos têm rota, e cada conteúdo tem o caminho de volta', () => {
  const app = ler('App.jsx')
  for (const rota of [ROTA_MATERIAL, ...MATERIAIS.map(m => m.rota)])
    assert.match(app, new RegExp(`<Route path="${rota}" element=\\{<RotaProtegida perfil="PROFISSIONAL">`), `App.jsx: falta a rota ${rota}, só para profissional`)
  for (const arquivo of ['CodigoEticaPage.jsx', 'DsmPage.jsx', 'DocumentosCfpPage.jsx']) {
    const codigo = ler(`pages/profissional/${arquivo}`)
    assert.match(codigo, /<DashboardLayout [^>]*>\s*<VoltarAoMaterial \/>/, `${arquivo}: falta o "← Material de apoio" no topo`)
  }
  assert.equal(MATERIAIS.length, 3)
  assert.ok(MATERIAIS.every(m => m.titulo && m.descricao && m.fonte), 'cada conteúdo precisa de título, descrição e fonte')
})

test('links externos só levam aos sites oficiais (CFP e APA), nunca a um PDF de terceiros', () => {
  const OFICIAIS = ['site.cfp.org.br', 'psychiatry.org']
  for (const url of Object.values(SITES_OFICIAIS)) {
    const { protocol, hostname } = new URL(url)
    assert.equal(protocol, 'https:', `${url}: use https`)
    assert.ok(OFICIAIS.includes(hostname), `${url}: fora dos sites oficiais`)
  }
  // O Código de Ética vai à página do CFP com o código atualizado (o PDF antigo quebrou), e o DSM-5, à página da APA
  assert.equal(SITES_OFICIAIS.codigoEtica, 'https://site.cfp.org.br/legislacao/codigo-de-etica-psicologia/')
  assert.equal(SITES_OFICIAIS.dsm, 'https://psychiatry.org/psychiatrists/practice/dsm')
  assert.match(ler('pages/profissional/CodigoEticaPage.jsx'), /href=\{SITES_OFICIAIS\.codigoEtica\}/)
  assert.match(ler('pages/profissional/DsmPage.jsx'), /href=\{SITES_OFICIAIS\.dsm\}/)

  // Em todo o site: endereço externo escrito direto num link só se for de um site oficial
  const foraDaLista = []
  for (const arquivo of arquivosJsx(PASTA_SRC)) {
    const codigo = readFileSync(arquivo, 'utf8')
    for (const m of codigo.matchAll(/href="(https?:\/\/[^"]+)"/g)) {
      const hostname = new URL(m[1]).hostname
      if (!OFICIAIS.includes(hostname)) foraDaLista.push(`${relative(PASTA_SRC, arquivo).split(sep).join('/')}: ${m[1]}`)
    }
  }
  assert.deepEqual(foraDaLista, [], 'Link externo fora dos sites oficiais: confira a fonte e ponha o endereço em materialApoio.js.')
})

test('links que abrem numa aba nova não dão à outra página acesso a esta (rel com noopener ou noreferrer)', () => {
  // noreferrer já inclui o noopener nos navegadores atuais; os links novos usam os dois
  const semRel = []
  for (const arquivo of arquivosJsx(PASTA_SRC)) {
    const codigo = readFileSync(arquivo, 'utf8')
    for (const m of codigo.matchAll(/<(?:a|Link)\b[^>]*target="_blank"[^>]*>/g))
      if (!/rel="[^"]*\b(noopener|noreferrer)\b/.test(m[0])) semRel.push(`${relative(PASTA_SRC, arquivo).split(sep).join('/')}: ${m[0].slice(0, 60)}`)
  }
  assert.deepEqual(semRel, [])
})
