/*
  Gera os ícones fixos em public/: os da aba (tema white) e os da tela inicial do celular, um par para o site e outro para o painel (/admin).
  Rode de novo se mudar o desenho em .vitepress/theme/lib/favicon.ts:
    node scripts/favicon.mjs
*/
import fs from 'node:fs'
import sharp from 'sharp'
import { transformSync } from 'esbuild'

/* o desenho está em TypeScript, que nem todo Node lê: o esbuild, que vem com o VitePress, converte antes */
const { code } = transformSync(fs.readFileSync('.vitepress/theme/lib/favicon.ts', 'utf8'), { loader: 'ts', format: 'esm' })
const { faviconGrid, faviconSvg, FAVICON_COLORS } = await import('data:text/javascript,' + encodeURIComponent(code))

fs.mkdirSync('public', { recursive: true })
const { ink, paper } = FAVICON_COLORS.white
const svg = faviconSvg(ink, paper)
fs.writeFileSync('public/favicon.svg', svg)
await sharp(Buffer.from(svg), { density: 1200 }).resize(180, 180, { kernel: 'nearest' }).png().toFile('public/apple-touch-icon.png')
await sharp(Buffer.from(svg), { density: 300 }).resize(32, 32, { kernel: 'nearest' }).png().toFile('public/favicon-32.png')

/* tela inicial: 180 para o iPhone, 192 e 512 para os manifests */
const inicial = (desenho, tamanho, arquivo) => sharp(Buffer.from(desenho), { density: 1200 }).resize(tamanho, tamanho, { kernel: 'nearest' }).png().toFile(`public/${arquivo}.png`)
/* o do painel é a janela com "m_" */
const painel = faviconSvg(ink, paper, 'janela')
fs.writeFileSync('public/painel-favicon.svg', painel)
await inicial(painel, 32, 'painel-favicon-32')
/*
  O iPhone pinta um degradê por cima deste ícone quando as cores são lisas. Com cada ponto variando até 6 tons,
  o que quase não se vê, ele deixa o desenho como está. Testado no aparelho: com 2 tons, o degradê volta.
  A semente fixa faz sair sempre a mesma imagem.
*/
async function semDegrade(grade, tamanho, arquivo) {
  const cores = [paper, ink].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  const pontos = Buffer.alloc(tamanho * tamanho * 3)
  let semente = 579597563
  for (let i = 0; i < pontos.length; i++) {
    const ponto = Math.floor(i / 3)
    const x = Math.floor(((ponto % tamanho) * 16) / tamanho)
    const y = Math.floor((Math.floor(ponto / tamanho) * 16) / tamanho)
    semente = (semente * 16807) % 2147483647
    const variacao = Math.round(((semente / 2147483647) * 2 - 1) * 6)
    pontos[i] = Math.max(0, Math.min(255, cores[grade[y][x] ? 1 : 0][i % 3] + variacao))
  }
  await sharp(pontos, { raw: { width: tamanho, height: tamanho, channels: 3 } }).png().toFile(`public/${arquivo}.png`)
}
await semDegrade(faviconGrid('janela'), 180, 'painel-touch-icon')
for (const t of [192, 512]) {
  await inicial(svg, t, `icone-${t}`)
  await inicial(painel, t, `painel-${t}`)
}
console.log('favicon gerado em public/')
