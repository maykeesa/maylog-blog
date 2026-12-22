import sharp from 'sharp'

/*
  Escolhe sozinho, para cada foto, o corte e o ajuste do pontilhado.

  1. Corte (bestCrop): mede o que se destaca do entorno em cor e luz e desliza a janela até
     a posição que pega mais disso, com preferência leve pelo centro.
  2. Tom (bestDither): pontilha a foto com várias combinações de brilho, contraste e
     realce local, compara cada resultado com a original e fica com o mais fiel às formas.
*/

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/* média em volta de cada ponto (janela quadrada de raio r), com soma acumulada */
function boxMean(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const sum = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += src[y * w + x]
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row
    }
  }
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1)
      const s = sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]
      out[y * w + x] = s / ((y1 - y0) * (x1 - x0))
    }
  }
  return out
}

/* peso do centro na escolha do corte: 0 = só o destaque conta */
const CENTER = 0.25

export async function bestCrop(input: Buffer, ratio: number, foco?: number): Promise<Box> {
  const meta = await sharp(input).metadata()
  const W = meta.width!, H = meta.height!
  const wide = W / H > ratio
  const width = wide ? Math.round(H * ratio) : W
  const height = wide ? H : Math.round(W / ratio)
  const free = wide ? W - width : H - height
  const at = (p: number): Box => ({ left: wide ? Math.round(free * p) : 0, top: wide ? 0 : Math.round(free * p), width, height })
  if (foco !== undefined) return at(Math.min(1, Math.max(0, foco)))
  if (free < 2) return at(0.5)

  const { data, info } = await sharp(input)
    .flatten({ background: '#ffffff' })
    .resize(200, 200, { fit: 'inside' })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  const w = info.width, h = info.height, ch = info.channels
  const sal = new Float32Array(w * h)
  /* luz e duas oposições de cor (vermelho-verde, azul-amarelo): cada uma comparada com o entorno */
  const planes = [0, 1, 2].map(() => new Float32Array(w * h))
  for (let i = 0; i < w * h; i++) {
    const r = data[i * ch] / 255, g = data[i * ch + (ch > 2 ? 1 : 0)] / 255, b = data[i * ch + (ch > 2 ? 2 : 0)] / 255
    planes[0][i] = 0.3 * r + 0.59 * g + 0.11 * b
    planes[1][i] = r - g
    planes[2][i] = b - (r + g) / 2
  }
  for (const [k, p] of planes.entries())
    for (const [near, far] of [[2, 16], [4, 32]]) {
      const a = boxMean(p, w, h, near), b = boxMean(p, w, h, far)
      const weight = k === 0 ? 1 : 1.5
      for (let i = 0; i < sal.length; i++) sal[i] += weight * Math.abs(a[i] - b[i])
    }
  /* só o que se destaca acima da média conta */
  let mean = 0
  for (const v of sal) mean += v
  mean /= sal.length
  const n = wide ? w : h
  const line = new Float32Array(n)
  let total = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, sal[y * w + x] - mean)
      line[wide ? x : y] += v
      total += v
    }
  if (!total) return at(0.5)
  const size = Math.max(1, Math.round(n * (wide ? width / W : height / H)))
  let best = 0.5, top = -1
  for (let o = 0; o + size <= n; o++) {
    let got = 0
    for (let i = o; i < o + size; i++) got += line[i]
    const p = n === size ? 0.5 : o / (n - size)
    const score = got / total - CENTER * (2 * p - 1) ** 2
    if (score > top) {
      top = score
      best = p
    }
  }
  return at(best)
}

/* pontilhado de Atkinson: 1 = tinta */
export function atkinson(gray: Float32Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h)
  const sp = [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, old = gray[i], nv = old < 0.5 ? 0 : 1, err = (old - nv) / 8
      out[i] = nv === 0 ? 1 : 0
      for (const [dx, dy] of sp) {
        const nx = x + dx, ny = y + dy
        if (nx >= 0 && nx < w && ny < h) gray[ny * w + nx] += err
      }
    }
  return out
}

/* quanto o pontilhado, visto de longe, repete as formas da foto (0 a 1) */
function likeness(bits: Uint8Array, ref: Float32Array, w: number, h: number): number {
  const lum = new Float32Array(bits.length)
  let ink = 0
  for (let i = 0; i < bits.length; i++) {
    lum[i] = 1 - bits[i]
    ink += bits[i]
  }
  const d = boxMean(lum, w, h, 2), r = boxMean(ref, w, h, 2)
  const mul = (a: Float32Array, b: Float32Array) => a.map((v, i) => v * b[i])
  const R = 9
  const md = boxMean(d, w, h, R), mr = boxMean(r, w, h, R)
  const dd = boxMean(mul(d, d), w, h, R), rr = boxMean(mul(r, r), w, h, R), dr = boxMean(mul(d, r), w, h, R)
  let score = 0, weight = 0
  for (let i = 0; i < d.length; i++) {
    const vd = Math.max(0, dd[i] - md[i] ** 2), vr = Math.max(0, rr[i] - mr[i] ** 2)
    /* áreas com desenho pesam mais; em áreas lisas não há forma para acertar */
    const k = Math.sqrt(vr)
    score += (k * (dr[i] - md[i] * mr[i])) / Math.sqrt((vd + 0.002) * (vr + 0.0002))
    weight += k
  }
  /* quase tudo tinta ou quase tudo papel é ruim de ler, mesmo que fiel */
  const share = ink / bits.length
  const extreme = Math.max(0, 0.3 - share, share - 0.7)
  return (weight ? score / weight : 0) - extreme
}

export async function bestDither(
  input: Buffer,
  box: Box,
  w: number,
  h: number,
  contraste?: number
): Promise<{ bits: Uint8Array; info: string }> {
  const base = sharp(input).flatten({ background: '#ffffff' }).extract(box).resize(w, h, { fit: 'fill' }).grayscale()
  const read = async (img: sharp.Sharp) => {
    const { data, info } = await img.toColourspace('b-w').raw().toBuffer({ resolveWithObject: true })
    const out = new Float32Array(w * h)
    for (let i = 0; i < out.length; i++) out[i] = data[i * info.channels] / 255
    return out
  }
  const plain = await read(base.clone().normalise())
  const local = await read(base.clone().normalise().clahe({ width: 85, height: 63, maxSlope: 3 }))

  let best = { bits: new Uint8Array(w * h), info: '' }, top = -Infinity
  for (const [name, src] of [['simples', plain], ['realce', local]] as const) {
    let mean = 0
    for (const v of src) mean += v
    mean = Math.min(0.98, Math.max(0.02, mean / src.length))
    for (const target of [0.4, 0.5, 0.6]) {
      const g = Math.min(2.5, Math.max(0.4, Math.log(target) / Math.log(mean)))
      for (const c of contraste ? [contraste] : [1, 1.3, 1.7]) {
        const gray = src.map((v) => Math.min(1, Math.max(0, (v ** g - 0.5) * c + 0.5)))
        const bits = atkinson(gray, w, h)
        const s = likeness(bits, plain, w, h)
        if (s > top) {
          top = s
          best = { bits, info: `${name} g${g.toFixed(2)} c${c} ${s.toFixed(3)}` }
        }
      }
    }
  }
  return best
}
