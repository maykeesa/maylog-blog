import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import type { MarkdownRenderer, SiteConfig } from 'vitepress'
import type { Plugin } from 'vite'
import { bilheteFiles, readBilhetes, withBreaks, type BilheteFile } from '../leitura/readBilhetes'

/*
  HTML e imagens dos bilhetes. Cada foto vira um .webp de até 1400 px, já girado para o lado certo e
  sem os dados escondidos do original (o sharp não copia o EXIF, onde o celular grava a localização).
*/

const LADO = 1400

async function toWebp(file: string): Promise<Buffer> {
  const gif = /\.gif$/i.test(file)
  const img = gif ? sharp(file, { animated: true }) : sharp(file).rotate()
  return img.resize({ width: LADO, height: gif ? undefined : LADO, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
}

/* tamanho com que a imagem sai, para a página reservar o espaço dela */
async function sizeOf(file: string): Promise<string> {
  const { width = 0, height = 0, orientation = 1 } = await sharp(file).metadata()
  const [w, h] = orientation >= 5 ? [height, width] : [width, height]
  const k = Math.min(1, LADO / Math.max(w, h))
  return `width="${Math.round(w * k)}" height="${Math.round(h * k)}"`
}

/* `site` vai na frente dos endereços das imagens, para o feed funcionar fora do blog */
export async function renderBilhete(md: MarkdownRenderer, { texto, imagens }: BilheteFile, site = ''): Promise<string> {
  let html = md.render(withBreaks(texto), { relativePath: 'bilhetes.md' })
  for (const { file, url, alt } of new Map(imagens.map((i) => [i.url, i])).values()) {
    const size = await sizeOf(file)
    const nome = alt ? '' : ' aria-label="abrir imagem"'
    html = html.replaceAll(`<img src="${url}"`, `<a href="${site}${url}" target="_blank" rel="noopener"${nome}><img src="${site}${url}" ${size}`)
  }
  html = html.replace(/(<a [^>]*><img [^>]*>)/g, '$1</a>')
  /* imagens seguidas viram uma galeria */
  return html.replace(/(?:<figure>(?:(?!<\/figure>)[\s\S])*<\/figure>\s*){2,}/g, (g) => `<div class="galeria">${g}</div>\n`)
}

/* no fim do build: grava as imagens dos bilhetes publicados */
export async function writeBilheteImages(config: SiteConfig) {
  const imagens = new Map(readBilhetes(bilheteFiles(config.srcDir)).flatMap((b) => b.imagens.map((i) => [i.url, i.file] as const)))
  for (const [url, file] of imagens) {
    const out = path.join(config.outDir, url)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, await toWebp(file))
  }
}

/* no modo dev: converte na hora em que a página pede */
export function bilheteImagesDev(): Plugin {
  const prontas = new Map<string, Buffer>()
  return {
    name: 'maylog-bilhete-images-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0]
        if (!url.startsWith('/midia/bilhetes/')) return next()
        try {
          let webp = prontas.get(url)
          if (!webp) {
            const imagem = readBilhetes(bilheteFiles(server.config.root)).flatMap((b) => b.imagens).find((i) => i.url === url)
            if (!imagem) return next()
            webp = await toWebp(imagem.file)
            prontas.set(url, webp)
          }
          res.setHeader('Content-Type', 'image/webp')
          res.end(webp)
        } catch (e) {
          next(e)
        }
      })
    }
  }
}
