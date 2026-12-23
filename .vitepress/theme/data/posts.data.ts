import fs from 'node:fs'
import path from 'node:path'
import { plain } from './plainText'
import { serieId } from '../lib/serieId'
import { temSumario } from '../lib/sumario'
import { coverOf } from '../../leitura/postCover'
import { readPost, type PostFields } from '../../leitura/readPost'

/*
  Lê todos os posts durante o build:
    conteudo/posts/NNN-slug/index.md      → versão em português (obrigatória)
    conteudo/posts/NNN-slug/index.en.md   → versão em inglês (opcional)
  O número do registro vem do começo do nome da pasta (ex.: 012-sobre-escrever).
*/

export interface PostText {
  titulo: string
  subtitulo: string
  resumo: string
  minutos: number
  serie?: string // nome da série, no idioma do texto
  sumario: boolean // o texto tem subtítulos suficientes para o sumário
}

export interface Post extends PostText {
  n: string
  slug: string
  url: string // /posts/NNN-slug/
  enUrl: string // /en/posts/NNN-slug
  data: string // 2026-11-13
  dataLog: string // 2026.11.13
  ano: string
  tema: string
  tags: string[]
  serieId?: string // igual em todas as partes da mesma série
  banner?: string
  capa?: string // imagem que representa o post: o banner ou a primeira imagem do texto
  contraste?: string
  comentarios: boolean
  en?: PostText
  ptOnly?: boolean // preenchido na versão traduzida da lista, quando o post não tem inglês
}

declare const data: Post[]
export { data }

function firstParagraph(body: string): string {
  const para = body
    .trim()
    .split(/\n\s*\n/)
    .find((p) => p.trim() && !/^(#|```|!\[|>|-|\*|\d+\.)/.test(p.trim()))
  return para ? plain(para) : ''
}

function readText(file: string, fallbackTitle: string): { campos: PostFields; content: string; text: PostText } {
  const { campos, content } = readPost(file)
  return {
    campos,
    content,
    text: {
      titulo: campos.titulo ?? fallbackTitle,
      subtitulo: campos.subtitulo ?? '',
      resumo: campos.resumo ?? firstParagraph(content),
      minutos: Math.max(1, Math.round(plain(content).split(' ').length / 200)),
      serie: campos.serie,
      sumario: temSumario(content)
    }
  }
}

export default {
  watch: ['../../../conteudo/posts/*/index.md', '../../../conteudo/posts/*/index.en.md'],
  load(files: string[]): Post[] {
    const ptFiles = files.filter((f) => f.endsWith(`${path.sep}index.md`) || f.endsWith('/index.md'))
    return ptFiles
      .map((file) => {
        const folder = path.basename(path.dirname(file))
        const n = (folder.match(/^(\d+)-/) || [])[1] || '000'
        const { campos, content, text } = readText(file, folder)
        const enFile = path.join(path.dirname(file), 'index.en.md')
        const en = fs.existsSync(enFile) ? readText(enFile, text.titulo).text : undefined
        const data = campos.data ?? ''
        return {
          ...text,
          n,
          slug: folder,
          url: `/posts/${folder}/`,
          enUrl: `/en/posts/${folder}`,
          data,
          dataLog: data.replace(/-/g, '.'),
          ano: data.slice(0, 4),
          tema: campos.tema ?? 'notas',
          tags: campos.tags,
          serieId: campos.serie && serieId(campos.serie),
          banner: campos.banner,
          capa: coverOf(path.dirname(file), content, campos.banner),
          contraste: campos.contraste,
          comentarios: campos.comentarios,
          en
        }
      })
      /* rascunhos (pastas com _) só aparecem no npm run dev; no build ficam de fora */
      .filter((p) => !p.slug.startsWith('_') || process.env.NODE_ENV !== 'production')
      .sort((a, b) => b.n.localeCompare(a.n))
  }
}
