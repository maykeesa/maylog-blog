import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apagar, listar, salvar } from '../api/_painel/bilhetes'
import { comDisputa, DIA_1, DIA_2, falha, foto, pastaNova, pedido } from './apoio'

test('publicar dá a data de agora e anota início e publicação', async (t) => {
  const p = pastaNova(t)
  const { salvo } = await salvar(p.armazem, pedido('publicar', 'oi'))
  assert.equal(salvo.caminho, 'bilhetes/2026/2026-12-31-2350.md')
  assert.equal(p.ler(salvo.caminho), '---\ninicio: 2026-12-31 23:50\npublicado: 2026-12-31 23:50\n---\noi')
})

test('rascunho publicado depois ganha a data nova, muda de ano e guarda o início', async (t) => {
  const p = pastaNova(t)
  const r = await salvar(p.armazem, pedido('rascunho', 'oi'))
  assert.equal(r.salvo.caminho, 'bilhetes/2026/_2026-12-31-2350.md')
  const { salvo, sairam } = await salvar(p.armazem, pedido('publicar', r.salvo.texto, r.salvo, { agora: DIA_2 }))
  assert.equal(salvo.caminho, 'bilhetes/2027/2027-01-02-1000.md')
  assert.deepEqual(sairam, [r.salvo.caminho])
  assert.match(salvo.texto, /^---\ninicio: 2026-12-31 23:50\npublicado: 2027-01-02 10:00\n---\n/)
  assert.deepEqual(p.arquivos(), [salvo.caminho])
})

test('a data não muda ao editar, nem ao sair do site e voltar', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', 'oi'))).salvo
  const b = (await salvar(p.armazem, pedido('publicar', `${a.texto} mais`, a, { agora: DIA_2 }))).salvo
  assert.equal(b.caminho, a.caminho)
  const fora = (await salvar(p.armazem, pedido('tirar', b.texto, b, { agora: DIA_2 }))).salvo
  assert.deepEqual(p.arquivos(), ['bilhetes/2026/_2026-12-31-2350.md'])
  const volta = (await salvar(p.armazem, pedido('publicar', fora.texto, fora, { agora: DIA_2 }))).salvo
  assert.equal(volta.caminho, a.caminho)
  assert.match(volta.texto, /publicado: 2026-12-31 23:50\n/)
  assert.deepEqual(p.arquivos(), [a.caminho])
})

test('rascunho de um publicado fica ao lado e só entra no lugar ao publicar', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', 'antes'))).salvo
  const r = (await salvar(p.armazem, pedido('rascunho', a.texto.replace('antes', 'depois'), a))).salvo
  assert.equal(r.caminho, 'bilhetes/2026/_2026-12-31-2350.md')
  assert.match(p.ler(a.caminho), /antes$/)
  const { salvo } = await salvar(p.armazem, pedido('publicar', r.texto, r, { noAr: a.versao, agora: DIA_2 }))
  assert.equal(salvo.caminho, a.caminho)
  assert.match(p.ler(a.caminho), /depois$/)
  assert.deepEqual(p.arquivos(), [a.caminho])
})

test('apagar o rascunho deixa o publicado; apagar o publicado leva os dois', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', 'um'))).salvo
  const r = (await salvar(p.armazem, pedido('rascunho', `${a.texto} dois`, a))).salvo
  await apagar(p.armazem, r)
  assert.deepEqual(p.arquivos(), [a.caminho])
  await salvar(p.armazem, pedido('rascunho', `${a.texto} dois`, a))
  await apagar(p.armazem, a)
  assert.deepEqual(p.arquivos(), [])
})

test('dois bilhetes no mesmo minuto: o segundo anda para o próximo', async (t) => {
  const p = pastaNova(t)
  await salvar(p.armazem, pedido('publicar', 'um'))
  const { salvo } = await salvar(p.armazem, pedido('publicar', 'dois'))
  assert.equal(salvo.caminho, 'bilhetes/2026/2026-12-31-2351.md')
})

test('a foto fica na pasta do ano antigo, e o caminho no texto se ajusta', async (t) => {
  const p = pastaNova(t)
  const r = (await salvar(p.armazem, pedido('rascunho', 'oi\n\n![mar](imagens/mar.jpg)', undefined, { fotos: [foto('mar.jpg')] }))).salvo
  const { salvo } = await salvar(p.armazem, pedido('publicar', r.texto, r, { agora: DIA_2 }))
  assert.match(salvo.texto, /!\[mar\]\(\.\.\/2026\/imagens\/mar\.jpg\)/)
  assert.deepEqual(p.arquivos(), ['bilhetes/2026/imagens/mar.jpg', 'bilhetes/2027/2027-01-02-1000.md'])
})

test('foto sai junto só quando nenhum outro bilhete usa', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', 'um ![](imagens/mar.jpg)', undefined, { fotos: [foto('mar.jpg')] }))).salvo
  const b = (await salvar(p.armazem, pedido('publicar', 'dois ![](imagens/mar.jpg)'))).salvo
  await apagar(p.armazem, a)
  assert.ok(p.arquivos().includes('bilhetes/2026/imagens/mar.jpg'))
  await salvar(p.armazem, pedido('publicar', 'dois, sem foto', b))
  assert.deepEqual(p.arquivos(), [b.caminho])
})

test('recusa o que se perderia: versão antiga, foto que falta, texto vazio', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', 'um'))).salvo
  await salvar(p.armazem, pedido('publicar', 'dois', a))
  await assert.rejects(salvar(p.armazem, pedido('publicar', 'três', a)), falha(409, /alterado em outro lugar/))
  assert.match(p.ler(a.caminho), /dois$/)
  await assert.rejects(salvar(p.armazem, pedido('publicar', '![](imagens/nada.jpg)')), falha(422, /nada\.jpg/))
  await assert.rejects(salvar(p.armazem, pedido('publicar', '---\ninicio: 2026-12-31\n---\n')), falha(400, /vazio/))
})

test('com o publicado mudado em outro lugar, o rascunho não passa por cima', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', 'um'))).salvo
  const r = (await salvar(p.armazem, pedido('rascunho', `${a.texto} rascunho`, a))).salvo
  p.escrever(a.caminho, 'mudado pelo PC')
  await assert.rejects(salvar(p.armazem, pedido('publicar', r.texto, r, { noAr: a.versao })), falha(409, /está no site mudou/))
  assert.equal(p.ler(a.caminho), 'mudado pelo PC')
})

test('gravação ao mesmo tempo: tenta três vezes e desiste com aviso', async (t) => {
  const p = pastaNova(t)
  const duas = comDisputa(p.armazem, 2)
  await salvar(duas.armazem, pedido('publicar', 'um'))
  assert.equal(duas.tentativas.total, 3)
  await assert.rejects(salvar(comDisputa(p.armazem, 3).armazem, pedido('publicar', 'dois')), falha(409, /ao mesmo tempo/))
  assert.equal((await listar(p.armazem)).length, 1)
})

test('o começo da escrita vem da tela quando o texto nunca foi salvo', async (t) => {
  const p = pastaNova(t)
  const { salvo } = await salvar(p.armazem, { ...pedido('publicar', 'oi', undefined, { agora: DIA_2 }), desde: DIA_1 })
  assert.match(salvo.texto, /inicio: 2026-12-31 23:50\npublicado: 2027-01-02 10:00/)
})
