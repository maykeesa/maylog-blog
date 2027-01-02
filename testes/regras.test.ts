import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ehRobo } from '../api/_robos'
import { caminhoDeFoto, lerPedido } from '../api/_painel/comum'
import { dataValida, enderecoDe, enderecoValido, inicioDe, jaPublicado, lerNome, marcarDatas } from '../api/_painel/regras'
import { conferirOrigem } from '../api/_painel/rotas'
import { salvarSite } from '../api/_painel/site'
import { versaoDe } from '../api/_painel/comum'
import { falha, pastaNova, pedido } from './apoio'

test('nome do bilhete vira data e hora', () => {
  const certo = { id: '2026-12-23-2215', data: '2026-12-23', hora: '22:15' }
  for (const nome of ['2026-12-23-2215.md', '_2026-12-23-2215.md', '202612232215.md']) assert.deepEqual(lerNome(nome), certo)
  for (const nome of ['2026-02-31-1000.md', '2026-12-23-2560.md', 'notas.md']) assert.equal(lerNome(nome), undefined)
})

test('endereço sai do título sem acento, e nunca parece número de registro', () => {
  assert.equal(enderecoDe('A paixão sempre será!'), 'a-paixao-sempre-sera')
  assert.equal(enderecoDe('100 dias'), 'n-100-dias')
  const longo = enderecoDe('palavra '.repeat(20))
  assert.ok(longo.length <= 60 && longo.endsWith('palavra') && enderecoValido(longo))
  for (const e of ['', 'Com Maiúscula', 'a--b', '../a', '001-a']) assert.equal(enderecoValido(e), false)
})

test('datas do topo entram, trocam e saem sem mexer no resto', () => {
  const um = marcarDatas('oi', { inicio: '2026-12-31 10:00', publicado: '2026-12-31 11:00' })
  assert.equal(inicioDe(um), '2026-12-31 10:00')
  assert.ok(jaPublicado(um))
  assert.equal(marcarDatas(um, {}), 'oi')
  assert.equal(marcarDatas('---\nlivro: Duna\n---\noi', { inicio: 'x' }), '---\ninicio: x\nlivro: Duna\n---\noi')
  assert.equal(jaPublicado('publicado: sim'), false)
  assert.ok(dataValida('2028-02-29') && !dataValida('2027-02-29'))
})

test('pedido estranho é recusado antes de chegar nos arquivos', () => {
  const ler = (extra: object) => () => lerPedido({ ...pedido('publicar', 'oi'), ...extra }, 'bilhete', 100)
  assert.throws(ler({ acao: 'apagar' }), falha(400))
  assert.throws(ler({ texto: 'x'.repeat(101) }), falha(400, /grande demais/))
  assert.throws(ler({ agora: { data: '2026-02-31', hora: '10:00' } }), falha(400, /Data/))
  assert.throws(ler({ fotos: [{ nome: 'a.jpg', base64: Buffer.from('<script>').toString('base64') }] }), falha(400, /não é um jpg/))
  for (const c of ['../segredo.jpg', 'posts/../site.jpg', 'site.yml', 'posts/a/index.md']) assert.throws(() => caminhoDeFoto(c), falha(400))
})

test('só a própria página grava', () => {
  const de = (origin?: string) => () => conferirOrigem(new Request('https://maylog.net/api', { headers: { host: 'maylog.net', ...(origin && { origin }) } }))
  assert.doesNotThrow(de('https://maylog.net'))
  for (const o of [undefined, 'null', 'https://outro.site']) assert.throws(de(o), falha(403))
})

test('site.yml: muda os textos, mas não a parte técnica nem o que quebraria o site', async (t) => {
  const p = pastaNova(t)
  const antes = 'site:\n  url: https://maylog.net\n  frase: oi\nagora:\n  itens:\n    - rotulo: humor\n      valor: bom\n'
  p.escrever('site.yml', antes)
  const versao = versaoDe(Buffer.from(antes))
  const salvar = (texto: string, v = versao) => salvarSite(p.armazem, { texto, versao: v })
  await assert.rejects(salvar(antes.replace('maylog.net', 'outro.net')), falha(422, /parte técnica/))
  await assert.rejects(salvar(antes.replace('valor: bom', 'valor: "bom')), falha(422, /ilegível/))
  await assert.rejects(salvar(antes.replace('bom', 'outro'), 'velha'), falha(409))
  assert.equal(p.ler('site.yml'), antes)
  await salvar(antes.replace('bom', 'ótimo'))
  assert.match(p.ler('site.yml'), /valor: ótimo/)
})

test('o contador separa robôs de leitores', () => {
  const robos = [
    null,
    '',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 11; moto g power) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
    'facebookexternalhit/1.1',
    'curl/8.5.0',
    'python-requests/2.32'
  ]
  const leitores = [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
    'Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0'
  ]
  for (const r of robos) assert.equal(ehRobo(r), true, String(r))
  for (const l of leitores) assert.equal(ehRobo(l), false, l)
})
