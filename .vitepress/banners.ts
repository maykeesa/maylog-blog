import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import type { Plugin } from 'vite'
import { atkinson, bestCrop, bestDither } from './autoDither'
import { coverOf } from './postCover'

/*
  Converte o banner de cada post (ou, sem banner, a primeira imagem do texto) em uma imagem pontilhada de 1 bit (PNG com fundo transparente),
  salva ao lado da original como <nome>.dither.png. Roda no começo do build e, no modo dev,
  sempre que um banner ou um index.md muda. Só reconverte o que mudou.
  Ao lado dela sai também <nome>.previa.webp: a foto real, reduzida e no mesmo corte.

  No topo do index.md:
    banner: banner.jpg

  O corte e o ajuste do pontilhado são escolhidos sozinhos para cada foto (autoDither.ts).
  Para mandar no resultado, no topo do index.md (os dois são opcionais):
    foco: topo        # topo | centro | base | esquerda | direita, ou de 0 a 100
    contraste: alto   # baixo | normal | alto
*/

export const BANNER_W = 340
export const BANNER_H = 190
const CONTRASTE: Record<string, number> = { baixo: 1.0, normal: 1.3, alto: 1.7 }

function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const out: Record<string, string> = {}
  if (!m) return out
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z_]+):\s*(.*)$/)
    if (kv) out[kv[1]] = kv[2].trim().replace(/^['"]|['"]$/g, '')
  }
  return out
}

export function ditherOutput(file: string) {
  return file.replace(/\.[^.]+$/, '.dither.png')
}
export function previewOutput(file: string) {
  return file.replace(/\.[^.]+$/, '.previa.webp')
}
/* arquivos gerados aqui, que não são imagens de origem */
const isGenerated = (file: string) => /\.(dither\.png|previa\.webp)$/.test(file)

async function savePng(bits: Uint8Array, w: number, h: number, out: string) {
  const rgba = Buffer.alloc(w * h * 4)
  for (let i = 0; i < bits.length; i++) rgba[i * 4 + 3] = bits[i] ? 255 : 0
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(out)
}

/*
  Cenas: mantêm o formato da imagem, só reduzidas para a largura pedida. Fotos coloridas ganham
  escala de tons esticada e contraste; as que já vêm em tons de cinza são pontilhadas como estão.
*/
async function convertScene(src: string, out: string, contraste: string, width: number) {
  const meta = await sharp(src).metadata()
  const faithful = meta.space === 'b-w' || (meta.channels as number) === 1
  const a = CONTRASTE[contraste] ?? CONTRASTE.normal
  let img = sharp(src).rotate().resize({ width }).grayscale()
  if (!faithful) img = img.normalise().linear(a, -(128 * (a - 1)))
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
  const gray = new Float32Array(info.width * info.height)
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * info.channels] / 255
  await savePng(atkinson(gray, info.width, info.height), info.width, info.height, out)
}

const FOCO: Record<string, number> = { topo: 0, esquerda: 0, centro: 0.5, base: 1, direita: 1 }
function focoOf(v?: string): number | undefined {
  if (!v) return undefined
  if (v in FOCO) return FOCO[v]
  const n = parseFloat(v)
  return Number.isFinite(n) ? n / 100 : undefined
}

/* imagem de um post (340×190): a versão pontilhada e a foto real, no mesmo corte */
async function convertCover(src: string, out: string, preview: string, fm: Record<string, string>) {
  const photo = await sharp(src).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  const box = await bestCrop(photo, BANNER_W / BANNER_H, focoOf(fm.foco))
  const { bits } = await bestDither(photo, box, BANNER_W, BANNER_H, CONTRASTE[fm.contraste])
  await savePng(bits, BANNER_W, BANNER_H, out)
  await sharp(photo).extract(box).resize(BANNER_W * 3, BANNER_H * 3, { fit: 'fill' }).webp({ quality: 80 }).toFile(preview)
}

const mtime = (f: string) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0)

/* lista as imagens de uma pasta e das subpastas (sem as versões já pontilhadas) */
function imagesIn(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return imagesIn(p)
    return /\.(jpe?g|png|webp)$/i.test(e.name) && !isGenerated(e.name) ? [p] : []
  })
}

/*
  Cenas pontilhadas: cenas/home/ e cenas/404/ (340 de largura, como estão),
  e a foto da página sobre em cenas/sobre/ (160 de largura, o tamanho do retrato, com contraste alto).
*/
function sceneOptions(rel: string): { width: number; contraste: string } {
  if (rel.startsWith('sobre/')) return { width: 160, contraste: 'alto' }
  return { width: BANNER_W, contraste: 'normal' }
}

async function ditherScenes(root: string, log: (m: string) => void) {
  for (const src of imagesIn(path.join(root, 'cenas'))) {
    const out = ditherOutput(src)
    if (mtime(out) >= mtime(src)) continue
    try {
      const { width, contraste } = sceneOptions(path.relative(path.join(root, 'cenas'), src).replace(/\\/g, '/'))
      await convertScene(src, out, contraste, width)
      log(`[maylog] cena pontilhada: ${path.relative(root, out).replace(/\\/g, '/')}`)
    } catch (e) {
      log(`[maylog] não deu para converter ${path.relative(root, src)}: ${(e as Error).message}`)
    }
  }
}

export async function ditherAll(root: string, log = (m: string) => console.log(m)) {
  await ditherScenes(root, log)
  const postsDir = path.join(root, 'posts')
  if (!fs.existsSync(postsDir)) return
  for (const dir of fs.readdirSync(postsDir)) {
    const md = path.join(postsDir, dir, 'index.md')
    if (!fs.existsSync(md)) continue
    const text = fs.readFileSync(md, 'utf8')
    const fm = frontmatter(text)
    const cover = coverOf(path.join(postsDir, dir), text, fm.banner)
    if (!cover) continue
    const src = path.join(postsDir, dir, cover)
    if (!fs.existsSync(src)) {
      log(`[maylog] banner não encontrado: posts/${dir}/${cover}`)
      continue
    }
    const out = ditherOutput(src)
    const preview = previewOutput(src)
    if (Math.min(mtime(out), mtime(preview)) >= Math.max(mtime(src), mtime(md))) continue
    try {
      await convertCover(src, out, preview, fm)
      log(`[maylog] imagem pontilhada: posts/${dir}/${path.basename(out)}`)
    } catch (e) {
      log(`[maylog] não deu para converter posts/${dir}/${cover}: ${(e as Error).message}`)
    }
  }
}

export function ditherBanners(): Plugin {
  let root = process.cwd()
  return {
    name: 'maylog-dither-banners',
    configResolved(c) {
      root = c.root
    },
    async buildStart() {
      await ditherAll(root)
    },
    configureServer(server) {
      const onChange = async (file: string) => {
        const rel = path.relative(root, file).replace(/\\/g, '/')
        if (!(rel.startsWith('posts/') || rel.startsWith('cenas/')) || isGenerated(rel)) return
        if (/\.(md|jpe?g|png|webp)$/i.test(rel)) await ditherAll(root)
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
    }
  }
}
