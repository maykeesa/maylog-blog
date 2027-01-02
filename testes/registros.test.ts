import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apagar, salvar } from '../api/_painel/registros'
import { DIA_2, falha, foto, pastaNova, pedido } from './apoio'

const TEXTO = '---\ntitulo: Meu texto\n---\nera uma vez'
const endereco = 'meu-texto'

test('rascunho novo anota o início e fica fora do site', async (t) => {
  const p = pastaNova(t)
  const { salvo } = await salvar(p.armazem, pedido('rascunho', TEXTO, undefined, { endereco }))
  assert.equal(salvo.caminho, 'posts/_meu-texto/index.md')
  assert.equal(salvo.texto, '---\ntitulo: Meu texto\ninicio: 2026-12-31\n---\nera uma vez')
})

test('publicar dá o próximo número e a data do dia, e as fotos vão junto', async (t) => {
  const p = pastaNova(t)
  p.escrever('posts/007-outro/index.md', '---\ntitulo: Outro\ndata: 2026-01-01\n---\noi')
  const texto = '---\ntitulo: Meu texto\nbanner: banner/capa.jpg\n---\n![mar](imagens/mar.jpg)'
  const r = (await salvar(p.armazem, pedido('rascunho', texto, undefined, { endereco, fotos: [foto('mar.jpg'), foto('capa.jpg', 'banner')] }))).salvo
  const { salvo } = await salvar(p.armazem, pedido('publicar', r.texto, r, { endereco, agora: DIA_2 }))
  assert.equal(salvo.caminho, 'posts/008-meu-texto/index.md')
  assert.match(salvo.texto, /inicio: 2026-12-31\ndata: 2027-01-02\n/)
  assert.deepEqual(p.arquivos(), ['posts/007-outro/index.md', 'posts/008-meu-texto/banner/capa.jpg', 'posts/008-meu-texto/imagens/mar.jpg', 'posts/008-meu-texto/index.md'])
})

test('número, endereço e data não mudam ao trocar o título, sair do site e voltar', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', TEXTO, undefined, { endereco }))).salvo
  assert.equal(a.caminho, 'posts/001-meu-texto/index.md')
  const b = (await salvar(p.armazem, pedido('publicar', a.texto.replace('Meu texto', 'Outro título'), a, { endereco: 'outro-titulo', agora: DIA_2 }))).salvo
  assert.equal(b.caminho, a.caminho)
  const fora = (await salvar(p.armazem, pedido('tirar', b.texto, b, { agora: DIA_2 }))).salvo
  assert.equal(fora.caminho, 'posts/_001-meu-texto/index.md')
  const volta = (await salvar(p.armazem, pedido('publicar', fora.texto, fora, { agora: DIA_2 }))).salvo
  assert.equal(volta.caminho, a.caminho)
  assert.match(volta.texto, /data: 2026-12-31\n/)
  assert.deepEqual(p.arquivos(), [a.caminho])
})

test('o número de um texto fora do site continua reservado', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', TEXTO, undefined, { endereco }))).salvo
  await salvar(p.armazem, pedido('tirar', a.texto, a))
  const { salvo } = await salvar(p.armazem, pedido('publicar', TEXTO, undefined, { endereco: 'segundo' }))
  assert.equal(salvo.caminho, 'posts/002-segundo/index.md')
})

test('alteração em rascunho fica ao lado, e descartar devolve o publicado intacto', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', TEXTO, undefined, { endereco }))).salvo
  const r = (await salvar(p.armazem, pedido('rascunho', `${a.texto}\n\n![](imagens/nova.jpg)`, a, { fotos: [foto('nova.jpg')] }))).salvo
  assert.equal(r.caminho, 'posts/001-meu-texto/_index.md')
  assert.equal(p.ler(a.caminho), a.texto)
  await assert.rejects(salvar(p.armazem, pedido('publicar', 'x', a)), falha(400))
  await assert.rejects(salvar(p.armazem, pedido('publicar', a.texto, a)), falha(409, /alteração em rascunho/))
  await apagar(p.armazem, r)
  assert.deepEqual(p.arquivos(), [a.caminho])
  assert.equal(p.ler(a.caminho), a.texto)
})

test('publicar a alteração troca o texto e limpa a foto que saiu', async (t) => {
  const p = pastaNova(t)
  const a = (await salvar(p.armazem, pedido('publicar', `${TEXTO}\n\n![](imagens/velha.jpg)`, undefined, { endereco, fotos: [foto('velha.jpg')] }))).salvo
  const r = (await salvar(p.armazem, pedido('rascunho', a.texto.replace('velha', 'nova'), a, { fotos: [foto('nova.jpg')] }))).salvo
  assert.ok(p.arquivos().includes('posts/001-meu-texto/imagens/velha.jpg'))
  await salvar(p.armazem, pedido('publicar', r.texto, r, { noAr: a.versao }))
  assert.deepEqual(p.arquivos(), ['posts/001-meu-texto/imagens/nova.jpg', 'posts/001-meu-texto/index.md'])
})

test('dois rascunhos com o mesmo título não se misturam', async (t) => {
  const p = pastaNova(t)
  await salvar(p.armazem, pedido('rascunho', TEXTO, undefined, { endereco }))
  const { salvo } = await salvar(p.armazem, pedido('rascunho', TEXTO, undefined, { endereco }))
  assert.equal(salvo.caminho, 'posts/_meu-texto-2/index.md')
})

test('apagar leva a pasta inteira e só ela', async (t) => {
  const p = pastaNova(t)
  p.escrever('posts/001-a/index.md', '---\ntitulo: A\ndata: 2026-01-01\n---\na')
  const b = (await salvar(p.armazem, pedido('publicar', `${TEXTO} ![](imagens/mar.jpg)`, undefined, { endereco, fotos: [foto('mar.jpg')] }))).salvo
  await apagar(p.armazem, b)
  assert.deepEqual(p.arquivos(), ['posts/001-a/index.md'])
})

test('recusa sem título, sem texto, com endereço ou data impossível', async (t) => {
  const p = pastaNova(t)
  const publicar = (texto: string, e = endereco) => salvar(p.armazem, pedido('publicar', texto, undefined, { endereco: e }))
  await assert.rejects(publicar('só texto'), falha(400, /título/))
  await assert.rejects(publicar('---\ntitulo: Meu texto\n---\n'), falha(400, /vazio/))
  await assert.rejects(publicar(TEXTO, '../fora'), falha(400, /endereço/))
  await assert.rejects(publicar(TEXTO, '001-meu-texto'), falha(400, /endereço/))
  await assert.rejects(publicar('---\ntitulo: Meu texto\ndata: 2026-02-31\n---\noi'), falha(422, /2026-02-31/))
  assert.deepEqual(p.arquivos(), [])
})

test('imagem dentro de código é exemplo, não foto que falta', async (t) => {
  const p = pastaNova(t)
  await salvar(p.armazem, pedido('publicar', `${TEXTO}\n\n\`\`\`md\n![](imagens/exemplo.jpg)\n\`\`\``, undefined, { endereco }))
  await assert.rejects(salvar(p.armazem, pedido('publicar', `${TEXTO}\n\n![](imagens/falta.jpg)`, undefined, { endereco })), falha(422, /falta\.jpg/))
})
