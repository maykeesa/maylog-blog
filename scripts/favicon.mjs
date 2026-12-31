/*
  Gera os ícones fixos em public/: os da aba (tema white) e os da tela inicial do celular, do site e do painel (/admin).
  Rode de novo se mudar o desenho em .vitepress/theme/lib/favicon.ts:
    node scripts/favicon.mjs
*/
import fs from 'node:fs'
import sharp from 'sharp'
import { transformSync } from 'esbuild'

/* o desenho está em TypeScript, que nem todo Node lê: o esbuild, que vem com o VitePress, converte antes */
const { code } = transformSync(fs.readFileSync('.vitepress/theme/lib/favicon.ts', 'utf8'), { loader: 'ts', format: 'esm' })
const { faviconSvg, FAVICON_COLORS } = await import('data:text/javascript,' + encodeURIComponent(code))

fs.mkdirSync('public', { recursive: true })
const { ink, paper } = FAVICON_COLORS.white
const svg = faviconSvg(ink, paper)
fs.writeFileSync('public/favicon.svg', svg)
await sharp(Buffer.from(svg), { density: 1200 }).resize(180, 180, { kernel: 'nearest' }).png().toFile('public/apple-touch-icon.png')
await sharp(Buffer.from(svg), { density: 300 }).resize(32, 32, { kernel: 'nearest' }).png().toFile('public/favicon-32.png')

/* tela inicial: 180 para o iPhone, 192 e 512 para os manifests */
const inicial = (desenho, tamanho, arquivo) => sharp(Buffer.from(desenho), { density: 1200 }).resize(tamanho, tamanho, { kernel: 'nearest' }).png().toFile(`public/${arquivo}.png`)
/* o do painel é o "m" com o cursor */
const painel = faviconSvg(ink, paper, 'cursor')
await inicial(painel, 180, 'painel-touch-icon')
for (const t of [192, 512]) {
  await inicial(svg, t, `icone-${t}`)
  await inicial(painel, t, `painel-${t}`)
}
console.log('favicon gerado em public/')
