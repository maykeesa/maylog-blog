import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import type { HeadConfig, SiteConfig, TransformContext } from 'vitepress'
import { readContent } from '../leitura/readContent'
import { bestCrop, bestDither } from './autoDither'
import { BANNER_H, BANNER_W, ditherOutput, previewOutput } from './banners'
import { coverOf } from '../leitura/postCover'
import { readPost, type ParsedPost } from '../leitura/readPost'
import { bilheteFiles, bilhetePorId, readBilhetes, type BilheteFile } from '../leitura/readBilhetes'
import { plain } from '../theme/data/plainText'
import { comeco, semImagens } from '../theme/lib/bilheteTexto'
import { feedLinks } from './feed'

const site = readContent()

/*
  Prévia do link ao compartilhar (WhatsApp, LinkedIn, X, Telegram…).
  - No build, gera og/<pasta> (1200×630) para cada post: o banner ou a primeira imagem do texto,
    em pontilhado (.png) ou na foto real (.jpg), conforme "previa.imagem" no conteudo/site.yml, ou a
    cena fixa do post quando não há imagem, com a marca maylog_ no canto. og/site.png serve as outras páginas.
  - Para cada bilhete, gera og/bilhete-<id>: a primeira foto dele, no mesmo estilo dos posts, ou uma cena.
  - Em cada página, escreve as tags Open Graph: título, descrição, imagem e endereço.
*/

const OG_W = 1200
const OG_H = 630
const INK = '#141414'
const PAPER = '#fafaf7'

interface Meta {
  titulo: string
  descricao: string
  n: string
  capa?: string
}

const root = process.cwd()
const postsDir = path.join(root, 'conteudo/posts')
const cache = new Map<string, ParsedPost>()

function read(file: string): ParsedPost | undefined {
  const known = cache.get(file)
  if (known || !fs.existsSync(file)) return known
  const post = readPost(file)
  cache.set(file, post)
  return post
}

function meta(folder: string): Meta {
  const post = read(path.join(postsDir, folder, 'index.md'))
  return {
    titulo: post?.campos.titulo ?? folder,
    descricao: post?.campos.subtitulo ?? post?.campos.resumo ?? site.frase,
    n: (folder.match(/^(\d+)-/) || [])[1] || '000',
    capa: post && coverOf(path.join(postsDir, folder), post.content, post.campos.banner)
  }
}

/* o VitePress escreve a descrição no HTML sem proteger as aspas retas, que a cortariam no meio */
const aspasCurvas = (s: string) => s.replace(/"([^"]*)"/g, '“$1”').replace(/"/g, '“')

/* bilhete não tem título: vale o começo do texto */
function metaBilhete(b: BilheteFile) {
  const texto = aspasCurvas(plain(semImagens(b.texto)))
  const foto = b.imagens[0]
  return {
    titulo: comeco(texto, 60) || `bilhete de ${b.data.split('-').reverse().join('.')}`,
    descricao: comeco(texto, 200) || aspasCurvas(foto?.alt ?? '') || site.frase,
    imagem: `bilhete-${b.id}.${foto && site.previa.imagem !== 'pontilhado' ? 'jpg' : 'png'}`,
    foto: foto?.file
  }
}
const idDoBilhete = (rel: string) => rel.match(/^bilhetes\/([^/[]+)\.md$/)?.[1]
const bilheteDe = (rel: string) => {
  const id = idDoBilhete(rel)
  return id ? bilhetePorId(root, id) : undefined
}

type Bits = { bits: Uint8Array; w: number; h: number }

/* lê um PNG pontilhado (gerado no build) e devolve os bits: 1 onde há tinta */
async function readBits(file: string): Promise<Bits | undefined> {
  if (!fs.existsSync(file)) return undefined
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const bits = new Uint8Array(info.width * info.height)
  for (let i = 0; i < bits.length; i++) bits[i] = data[i * 4 + 3] > 127 ? 1 : 0
  return { bits, w: info.width, h: info.height }
}

/* cenas da home, em ordem alfabética (a mesma regra de sceneFor no site) */
const scenesDir = path.join(root, 'conteudo/cenas/home')
function homeScenes(): string[] {
  if (!fs.existsSync(scenesDir)) return []
  return fs
    .readdirSync(scenesDir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && !f.endsWith('.dither.png'))
    .map((f) => f.replace(/\.[^.]+$/, ''))
    .sort()
}
const sceneBits = (name: string) => readBits(path.join(scenesDir, `${name}.dither.png`))
const blank = (): Bits => ({ bits: new Uint8Array(340 * 190), w: 340, h: 190 })

/* foto real do post, quando o conteudo/site.yml pede foto e o post tem imagem */
function photoOf(folder: string, m: Meta): string | undefined {
  if (site.previa.imagem === 'pontilhado' || !m.capa) return undefined
  const file = previewOutput(path.join(postsDir, folder, m.capa))
  return fs.existsSync(file) ? file : undefined
}

/* bits do post: da imagem pontilhada, ou da cena fixa do post quando não há imagem */
async function postBits(folder: string, m: Meta): Promise<Bits> {
  if (m.capa) {
    const fromPost = await readBits(ditherOutput(path.join(postsDir, folder, m.capa)))
    if (fromPost) return fromPost
  }
  return cenaFixa(m.n)
}

/* a foto do bilhete em pontilhado, com o corte escolhido como nos banners */
async function fotoBits(file: string): Promise<Bits> {
  const foto = await sharp(file).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  const { bits } = await bestDither(foto, await bestCrop(foto, BANNER_W / BANNER_H), BANNER_W, BANNER_H)
  return { bits, w: BANNER_W, h: BANNER_H }
}

/* sempre a mesma cena para o mesmo número */
async function cenaFixa(numero: string): Promise<Bits> {
  const list = homeScenes()
  const n = parseInt(numero, 10) || 0
  return (list.length && (await sceneBits(list[n % list.length]))) || blank()
}

function hex(c: string) {
  const v = parseInt(c.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/* a marca maylog_ e o que vier depois dela; aqui o "log" não é pequeno como no site, porque sumiria na prévia do WhatsApp */
const marca = (label: string) => `maylog_${label}`
const larguraDaMarca = (label: string) => Math.round(36 + (7 + label.length) * 34 * 0.6)

const badge = (label: string) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}">
      <rect x="40" y="40" width="${larguraDaMarca(label)}" height="72" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>
      <text x="58" y="89" font-family="IBM Plex Mono, DejaVu Sans Mono, Consolas, monospace" font-size="34" font-weight="700" fill="${INK}">${marca(label)}</text>
    </svg>`
  )

/* foto real: em JPG, porque um PNG ficaria pesado demais para a prévia dos aplicativos */
async function photoCard(file: string, label: string, out: string) {
  const photo = await sharp(file)
    .rotate()
    .resize(OG_W, OG_H, { fit: 'cover' })
    .grayscale(site.previa.imagem === 'foto-pb')
    .toColourspace('srgb')
    .png()
    .toBuffer()
  await sharp(photo).composite([{ input: badge(label) }]).jpeg({ quality: 82, mozjpeg: true }).toFile(out)
}

async function card(art: { bits: Uint8Array; w: number; h: number }, label: string, out: string) {
  const ink = hex(INK), paper = hex(PAPER)
  const rgb = Buffer.alloc(art.w * art.h * 3)
  for (let i = 0; i < art.bits.length; i++) rgb.set(art.bits[i] ? ink : paper, i * 3)
  /*
    Cenas da home (faixas bem largas): mostradas inteiras, emolduradas no papel, em vez de recortadas.
    Imagens dos posts (16:9): ampliadas para preencher a imagem toda.
  */
  if (art.w / art.h > 2.2) {
    const s = Math.floor((OG_W - 180) / art.w)
    const w = art.w * s, h = art.h * s
    /* etiqueta em cima e a faixa logo abaixo (o X escreve o título no canto de baixo) */
    const labelTop = Math.round((OG_H - h - 108) / 2)
    const left = Math.round((OG_W - w) / 2), top = labelTop + 108
    const strip = await sharp(rgb, { raw: { width: art.w, height: art.h, channels: 3 } })
      .resize(w, h, { kernel: 'nearest' })
      .png()
      .toBuffer()
    const frame = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}">
        <rect x="${left - 6}" y="${top - 6}" width="${w + 12}" height="${h + 12}" fill="none" stroke="${INK}" stroke-width="3"/>
        <rect x="${left - 6}" y="${labelTop}" width="${larguraDaMarca(label)}" height="72" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>
        <text x="${left + 12}" y="${labelTop + 49}" font-family="IBM Plex Mono, DejaVu Sans Mono, Consolas, monospace" font-size="34" font-weight="700" fill="${INK}">${marca(label)}</text>
      </svg>`
    )
    await sharp({ create: { width: OG_W, height: OG_H, channels: 3, background: PAPER } })
      .composite([{ input: strip, left, top }, { input: frame }])
      .png({ compressionLevel: 9, palette: true })
      .toFile(out)
    return
  }
  /* amplia sem suavizar (pixels nítidos) e recorta para 1200×630; a etiqueta fica no canto de cima, longe do título que o X escreve embaixo */
  const scale = Math.ceil(Math.max(OG_W / art.w, OG_H / art.h))
  const big = await sharp(rgb, { raw: { width: art.w, height: art.h, channels: 3 } })
    .resize(art.w * scale, art.h * scale, { kernel: 'nearest' })
    .png()
    .toBuffer()
  await sharp(big)
    .resize(OG_W, OG_H, { fit: 'cover', kernel: 'nearest' })
    .composite([{ input: badge(label) }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(out)
}

/* título e descrição da página (usados na aba e no <meta name="description"> do VitePress) */
export function pageInfo(relativePath: string): { title?: string; description?: string } {
  const bilhete = bilheteDe(relativePath)
  if (bilhete) {
    const { titulo, descricao } = metaBilhete(bilhete)
    return { title: titulo, description: descricao }
  }
  if (!relativePath.startsWith('posts/')) return {}
  const m = meta(relativePath.split('/')[1])
  return { title: m.titulo, description: aspasCurvas(m.descricao) }
}

/* no fim do build */
export async function writeOgImages(config: SiteConfig) {
  const dir = path.join(config.outDir, 'og')
  fs.mkdirSync(dir, { recursive: true })
  await card((await sceneBits('mar')) || blank(), '', path.join(dir, 'site.png'))
  for (const b of readBilhetes(bilheteFiles(root))) {
    const { imagem, foto } = metaBilhete(b)
    const out = path.join(dir, imagem)
    if (foto && site.previa.imagem !== 'pontilhado') await photoCard(foto, ' · bilhete', out)
    else await card(foto ? await fotoBits(foto) : await cenaFixa(b.id.replace(/-/g, '')), ' · bilhete', out)
  }
  if (!fs.existsSync(postsDir)) return
  for (const folder of fs.readdirSync(postsDir)) {
    if (folder.startsWith('_') || !fs.existsSync(path.join(postsDir, folder, 'index.md'))) continue
    const m = meta(folder)
    const label = ` · nº ${m.n}`
    const photo = photoOf(folder, m)
    if (photo) await photoCard(photo, label, path.join(dir, `${folder}.jpg`))
    else await card(await postBits(folder, m), label, path.join(dir, `${folder}.png`))
  }
}

/* tags de cada página */
export function ogHead({ pageData }: TransformContext): HeadConfig[] {
  const base = site.url.replace(/\/$/, '')
  const rel = pageData.relativePath
  const folder = rel.startsWith('posts/') ? rel.split('/')[1] : ''

  /* "título · maylog", sem repetir o nome quando o título já tem a palavra maylog */
  const withSite = (t: string) => (t.toLowerCase().includes(site.nome.toLowerCase()) ? t : `${t} · ${site.nome}`)
  let title = site.nome
  let description = site.frase
  let image = `${base}/og/site.png`
  let type = 'website'
  let pathName = '/' + rel.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')

  const bilhete = bilheteDe(rel)
  if (bilhete) {
    const m = metaBilhete(bilhete)
    title = withSite(m.titulo)
    description = m.descricao
    image = `${base}/og/${m.imagem}`
    type = 'article'
  } else if (folder) {
    const m = meta(folder)
    title = withSite(m.titulo)
    description = m.descricao
    image = `${base}/og/${folder}.${photoOf(folder, m) ? 'jpg' : 'png'}`
    type = 'article'
    pathName = `/posts/${folder}/`
  } else if (pageData.frontmatter.titulo) {
    title = withSite(String(pageData.frontmatter.titulo))
  }

  const url = base + pathName
  return [
    ['meta', { property: 'og:site_name', content: site.nome }],
    ['meta', { property: 'og:type', content: type }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { property: 'og:url', content: url }],
    ['meta', { property: 'og:image', content: image }],
    ['meta', { property: 'og:image:width', content: String(OG_W) }],
    ['meta', { property: 'og:image:height', content: String(OG_H) }],
    ['meta', { property: 'og:locale', content: 'pt_BR' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['link', { rel: 'canonical', href: url }],
    ...feedLinks()
  ]
}
