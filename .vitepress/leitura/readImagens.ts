import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { safeDecode } from '../theme/lib/safeDecode'

/*
  Imagens de um bilhete: ![descrição](imagens/foto.jpg), com o caminho a partir do arquivo.
  O endereço no site é próprio (/midia/bilhetes/foto.1a2b3c4d.webp), e o arquivo é criado em
  saida/bilhetes.ts. O código no nome vem do conteúdo: trocou a foto, trocou o endereço.
*/

export interface Imagem {
  file: string
  url: string
  alt: string
}

/* vai até a extensão, então aceita espaços e parênteses no nome: "foto (1).jpg" */
const IMAGEM = /!\[([^\]]*)\]\(\s*<?((?:(?!\]\().)+?\.(?:jpe?g|png|webp|gif))>?\s*\)/gi
const OUTRA = /!\[[^\]]*\]\(\s*<?(?!https?:|\/midia\/)([^)>]+)>?\s*\)/gi

const conteudo = () => path.resolve(process.cwd(), 'conteudo') + path.sep

function urlOf(file: string): string {
  const hash = createHash('md5').update(fs.readFileSync(file)).digest('hex').slice(0, 8)
  const nome = path.parse(file).name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `/midia/bilhetes/${nome || 'imagem'}.${hash}.webp`
}

/* troca os caminhos pelos endereços do site e deixa cada imagem num parágrafo só dela */
export function readImagens(texto: string, dir: string): { texto: string; imagens: Imagem[]; erros: string[] } {
  const imagens: Imagem[] = []
  const erros: string[] = []
  const novo = texto.replace(IMAGEM, (all: string, alt: string, src: string) => {
    if (/^https?:/i.test(src)) return `\n\n${all}\n\n`
    const file = [src, safeDecode(src)].map((s) => path.resolve(dir, s)).find((f) => fs.existsSync(f))
    if (!file) {
      erros.push(`a imagem "${src}" não foi encontrada`)
      return ''
    }
    if (!file.startsWith(conteudo())) {
      erros.push(`a imagem "${src}" precisa estar dentro da pasta conteudo`)
      return ''
    }
    const url = urlOf(file)
    imagens.push({ file, url, alt })
    return `\n\n![${alt}](${url})\n\n`
  })
  for (const [, src] of novo.matchAll(OUTRA)) erros.push(`a imagem "${src}" não é jpg, png, webp nem gif`)
  return { texto: novo.replace(/\n{3,}/g, '\n\n').trim(), imagens, erros }
}

/* o texto sem as imagens e as legendas delas (a linha em itálico logo embaixo) */
export const semImagens = (texto: string) => texto.replace(/!\[[^\]]*\]\([^)]*\)(\s*\n\s*\*[^*\n]+\*(?=\s*(\n|$)))?/g, '').trim()
