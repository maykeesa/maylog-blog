import type { Post } from '../data/posts.data'
import { data as site } from '../data/site.data'
import { loadBits, previewOf } from './banners'
import { sceneUrl } from './scenes'
import { sceneFor } from './sceneFor'

/*
  Desenha a imagem para os stories (1080×1920) num canvas.
  Dois formatos: "capa" (imagem do post, título, subtítulo, tags) e "citacao" (um trecho em destaque).
  O rodapé fica acima da faixa de baixo que o Instagram cobre com o campo de resposta.
*/

/* o que a imagem usa de um post; um bilhete preenche só uma parte */
export type StorySubject = Pick<Post, 'slug' | 'n' | 'dataLog' | 'titulo' | 'subtitulo' | 'tema' | 'tags' | 'capa'> & { foto?: string }

export type StoryLayout = 'capa' | 'citacao'
export type StoryTheme = 'white' | 'dark' | 'sepia'

/* mesmas cores de tokens.css */
const T: Record<StoryTheme, { bg: string; ink: string; muted: string; rule: string; bar: string; link: string; imgInk: string; paper: string | null }> = {
  white: { bg: '#fafaf7', ink: '#141414', muted: '#6b6a64', rule: '#d9d7cf', bar: '#ebe9e2', link: '#1f3fae', imgInk: '#141414', paper: null },
  dark: { bg: '#121212', ink: '#dcdad3', muted: '#8b8981', rule: '#2f2e2b', bar: '#1f1f1d', link: '#93a9e0', imgInk: '#141414', paper: '#d9d7cf' },
  sepia: { bg: '#f1e7d0', ink: '#3b2f22', muted: '#7d6a52', rule: '#d8c8a6', bar: '#e5d6b6', link: '#8b2e1a', imgInk: '#3b2f22', paper: null }
}
const SERIF = '"Source Serif 4", Georgia, serif'
const MONO = '"IBM Plex Mono", "Courier New", monospace'

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function bitsCanvas(bits: Uint8Array, w: number, h: number, ink: string, paper: string | null) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const i0 = hex(ink), p0 = paper ? hex(paper) : null
  for (let i = 0; i < bits.length; i++) {
    const col = bits[i] ? i0 : p0
    if (!col) continue
    img.data.set([col[0], col[1], col[2], 255], i * 4)
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/* foto do post num canvas; o preto e branco é feito ponto a ponto porque o Safari não tem ctx.filter */
async function photoCanvas(url: string, pb: boolean) {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  if (pb) {
    const d = ctx.getImageData(0, 0, c.width, c.height)
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 0.2126 * d.data[i] + 0.7152 * d.data[i + 1] + 0.0722 * d.data[i + 2]
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v
    }
    ctx.putImageData(d, 0, 0)
  }
  return c
}

/* imagem do post no estilo do conteudo/site.yml: a foto real, o pontilhado ou a cena */
async function postArt(p: StorySubject, ink: string, paper: string | null) {
  if (p.foto) {
    try {
      return { canvas: await photoCanvas(p.foto, false), smooth: true }
    } catch {
      /* a foto do bilhete não carregou: usa a cena */
    }
  }
  const foto = previewOf(p)?.foto
  if (site.previa.imagem !== 'pontilhado' && foto) {
    try {
      return { canvas: await photoCanvas(foto, site.previa.imagem === 'foto-pb'), smooth: true }
    } catch {
      /* a foto não carregou: tenta o pontilhado */
    }
  }
  const { bits, w, h } = await postBits(p)
  return { canvas: bitsCanvas(bits, w, h, ink, paper), smooth: false }
}

async function postBits(p: StorySubject): Promise<{ bits: Uint8Array; w: number; h: number }> {
  const b = previewOf(p)
  if (b?.dither) {
    try {
      return await loadBits(b.dither)
    } catch {
      /* não carregou: cai na cena */
    }
  }
  const url = sceneUrl(sceneFor(p))
  if (url) return loadBits(url)
  return { bits: new Uint8Array(340 * 190), w: 340, h: 190 }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = []
  let cur = ''
  /* o espaço \u00a0 não separa palavras */
  for (const w of text.split(/[^\S\u00a0]+/)) {
    const t = cur ? `${cur} ${w}` : w
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur)
      cur = w
    } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

/* como o wrap, mas por itens separados por " · " (um item nunca é partido) */
function wrapItems(ctx: CanvasRenderingContext2D, items: string[], maxW: number, maxLines: number) {
  const sep = ' · '
  const lines: string[] = []
  let cur = ''
  for (let i = 0; i < items.length; i++) {
    const t = cur ? cur + sep + items[i] : items[i]
    if (ctx.measureText(t).width <= maxW || !cur) {
      cur = t
      continue
    }
    if (lines.length === maxLines - 1) {
      /* última linha cheia: fecha com "…" no lugar do que sobrou */
      while (cur.includes(sep) && ctx.measureText(cur + sep + '…').width > maxW) cur = cur.slice(0, cur.lastIndexOf(sep))
      return [...lines, cur + sep + '…']
    }
    lines.push(cur)
    cur = items[i]
  }
  if (cur) lines.push(cur)
  return lines
}

export interface StoryLabels {
  entry: string
  excerpt: string
  readFull: string
}

/* bilhete: sem número no topo e, se o texto for comprido, sem a imagem, para caber inteiro */
export async function drawStory(
  p: StorySubject,
  opts: { layout: StoryLayout; theme: StoryTheme; quote: string; url: string; labels: StoryLabels; bilhete?: boolean }
) {
  try {
    await Promise.all(
      ['600 96px "Source Serif 4"', 'italic 400 46px "Source Serif 4"', '700 64px "IBM Plex Mono"', '400 30px "IBM Plex Mono"'].map((f) =>
        document.fonts.load(f)
      )
    )
  } catch {
    /* sem as fontes, usa as de reserva */
  }
  const c = T[opts.theme]
  const cv = document.createElement('canvas')
  cv.width = 1080
  cv.height = 1920
  const ctx = cv.getContext('2d')!
  const M = 72, W = 1080 - 2 * M

  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, 1080, 1920)

  /* logo */
  ctx.fillStyle = c.ink
  ctx.font = `700 64px ${MONO}`
  ctx.fillText('may', M, 300)
  const w1 = ctx.measureText('may').width
  ctx.font = `400 64px ${MONO}`
  ctx.fillText('log', M + w1, 300)
  ctx.fillRect(M + w1 + ctx.measureText('log').width + 6, 306, 34, 7)

  /* barra cinza */
  ctx.fillStyle = c.bar
  ctx.fillRect(M, 360, W, 62)
  ctx.fillStyle = c.ink
  ctx.font = `400 27px ${MONO}`
  const heading = opts.layout === 'capa' ? opts.labels.entry : opts.labels.excerpt
  ctx.fillText(opts.bilhete ? `▸ ${heading}` : `▸ ${heading} ${p.n}`, M + 18, 401)
  ctx.textAlign = 'right'
  ctx.fillStyle = c.muted
  ctx.fillText(p.dataLog, M + W - 18, 401)
  ctx.textAlign = 'left'

  const { canvas: art, smooth } = await postArt(p, c.imgInk, c.paper)
  ctx.imageSmoothingEnabled = smooth
  ctx.imageSmoothingQuality = 'high'

  if (opts.layout === 'capa') {
    /* as linhas vêm antes da imagem: com muito texto, ela perde altura para nada chegar ao rodapé */
    ctx.font = `600 96px ${SERIF}`
    const titulo = wrap(ctx, p.titulo, W).slice(0, 4)
    ctx.font = `italic 400 46px ${SERIF}`
    const sub = p.subtitulo ? wrap(ctx, p.subtitulo, W).slice(0, 3) : []
    ctx.font = `400 30px ${MONO}`
    const etiquetas = [p.tema, ...p.tags.map((t) => '#' + t)]
    const textH = titulo.length * 104 + (sub.length ? 10 + sub.length * 62 : 0) + 24
    const tagsH = (wrapItems(ctx, etiquetas, W, 3).length - 1) * 44
    const full = Math.round((W * art.height) / art.width)
    const bh = Math.min(full, Math.max(200, 1520 - 462 - 120 - textH - tagsH))
    const srcH = (art.height * bh) / full
    ctx.drawImage(art, 0, (art.height - srcH) / 2, art.width, srcH, M, 462, W, bh)
    ctx.fillStyle = c.rule
    ctx.fillRect(M, 462 + bh + 18, W, 2)
    let y = 462 + bh + 120
    ctx.fillStyle = c.ink
    ctx.font = `600 96px ${SERIF}`
    for (const l of titulo) {
      ctx.fillText(l, M, y)
      y += 104
    }
    if (sub.length) {
      y += 10
      ctx.fillStyle = c.muted
      ctx.font = `italic 400 46px ${SERIF}`
      for (const l of sub) {
        ctx.fillText(l, M, y)
        y += 62
      }
    }
    y += 24
    ctx.fillStyle = c.muted
    ctx.font = `400 30px ${MONO}`
    /* tema e tags quebram em linhas sem partir uma tag; o que não couber acima do rodapé vira "…" */
    y = Math.min(y, 1520)
    const maxLines = Math.max(1, Math.floor((1520 - y) / 44) + 1)
    for (const l of wrapItems(ctx, etiquetas, W, maxLines)) {
      ctx.fillText(l, M, y)
      y += 44
    }
  } else {
    if (opts.quote) {
      ctx.fillStyle = c.link
      ctx.font = `700 240px ${SERIF}`
      ctx.fillText('“', M - 8, 680)
    }
    let lines: string[] = [], lh = 100
    /* maior letra em que o texto cabe na altura pedida, até a menor de todas */
    const fit = (height: number) => {
      let size = 78
      do {
        ctx.font = `italic 400 ${size}px ${SERIF}`
        lh = Math.round(size * 1.28)
        lines = wrap(ctx, opts.quote, W)
        size -= 4
      } while (lines.length * lh > height && size >= 46)
      return lines.length * lh <= height
    }
    /* no bilhete, a assinatura é a mídia citada e pode ocupar duas linhas, tiradas do espaço do texto */
    ctx.font = `400 32px ${MONO}`
    const assinatura = p.titulo ? (opts.bilhete ? wrap(ctx, `— ${p.titulo}`, W) : [`— ${p.titulo}`]) : []
    if (assinatura.length > 2) {
      assinatura.length = 2
      assinatura[1] = assinatura[1].slice(0, 46) + '…'
    }
    const extra = Math.max(0, assinatura.length - 1) * 44
    let room = 480 - extra
    const withArt = fit(room) || !opts.bilhete
    if (!withArt) fit((room = 790 - extra))
    /* trecho longo demais mesmo na letra menor: termina em "…" antes da imagem */
    const max = Math.floor(room / lh)
    if (lines.length > max) {
      lines = lines.slice(0, max)
      let last = lines[max - 1]
      while (last.includes(' ') && ctx.measureText(last + '…').width > W) last = last.slice(0, last.lastIndexOf(' '))
      lines[max - 1] = last.replace(/[\s,.;:!?…]+$/, '') + '…'
    }
    let qy = opts.quote ? 690 : 440
    ctx.fillStyle = c.ink
    for (const l of lines) {
      ctx.fillText(l, M, qy)
      qy += lh
    }
    ctx.fillStyle = c.muted
    ctx.font = `400 32px ${MONO}`
    assinatura.forEach((l, i) => ctx.fillText(l, M, qy + 30 + i * 44))
    /* faixa da imagem do post, recortada do meio e apoiada logo acima do rodapé */
    const full = (W * art.height) / art.width
    /* a foto de um bilhete ocupa todo o espaço que o texto deixou */
    const topo = qy + (assinatura.length ? 30 + assinatura.length * 44 : 0) + (opts.quote ? 0 : 32)
    const fh = Math.round(Math.min(full, p.foto ? Math.max(280, 1520 - topo) : 280))
    const sh = (art.height * fh) / full
    if (withArt) ctx.drawImage(art, 0, (art.height - sh) / 2, art.width, sh, M, opts.quote ? 1520 - fh : topo + (1520 - topo - fh) / 2, W, fh)
  }

  /* rodapé */
  ctx.fillStyle = c.rule
  ctx.fillRect(M, 1560, W, 2)
  ctx.fillStyle = c.ink
  ctx.font = `500 34px ${MONO}`
  ctx.fillText(opts.labels.readFull, M, 1622)
  ctx.fillStyle = c.muted
  ctx.font = `400 26px ${MONO}`
  ctx.fillText(opts.url.replace(/^https?:\/\//, ''), M, 1666)

  return cv
}
