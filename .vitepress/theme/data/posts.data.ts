import path from 'node:path'
import { plain } from './plainText'
import { comecouAntes, comPontos } from '../lib/datas'
import { serieId } from '../lib/serieId'
import { temSumario } from '../lib/sumario'
import { coverOf } from '../../leitura/postCover'
import { readPost } from '../../leitura/readPost'

/*
  Lê todos os posts durante o build, um por pasta: conteudo/posts/NNN-slug/index.md
  O número do registro vem do começo do nome da pasta (ex.: 012-sobre-escrever).
*/

export interface Post {
  titulo: string
  subtitulo: string
  resumo: string
  minutos: number
  serie?: string // nome da série
  sumario: boolean // o texto tem subtítulos suficientes para o sumário
  n: string
  slug: string
  url: string // /posts/NNN-slug/
  data: string // 2026-11-13
  dataLog: string // 2026.11.13
  inicioLog?: string // quando começou a ser escrito, se foi antes do dia da publicação
  ano: string
  tema: string
  tags: string[]
  serieId?: string // igual em todas as partes da mesma série
  banner?: string
  capa?: string // imagem que representa o post: o banner ou a primeira imagem do texto
  contraste?: string
  comentarios: boolean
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

export default {
  watch: ['../../../conteudo/posts/*/index.md'],
  load(files: string[]): Post[] {
    return files
      .map((file) => {
        const folder = path.basename(path.dirname(file))
        const n = (folder.match(/^(\d+)-/) || [])[1] || '000'
        const { campos, content } = readPost(file)
        const data = campos.data ?? ''
        return {
          titulo: campos.titulo ?? folder,
          subtitulo: campos.subtitulo ?? '',
          resumo: campos.resumo ?? firstParagraph(content),
          minutos: Math.max(1, Math.round(plain(content).split(' ').length / 200)),
          serie: campos.serie,
          sumario: temSumario(content),
          n,
          slug: folder,
          url: `/posts/${folder}/`,
          data,
          dataLog: comPontos(data),
          inicioLog: comecouAntes(campos.inicio, data) ? comPontos(campos.inicio) : undefined,
          ano: data.slice(0, 4),
          tema: campos.tema ?? 'notas',
          tags: campos.tags,
          serieId: campos.serie && serieId(campos.serie),
          banner: campos.banner,
          capa: coverOf(path.dirname(file), content, campos.banner),
          contraste: campos.contraste,
          comentarios: campos.comentarios
        }
      })
      /* rascunhos (pastas com _) só aparecem no npm run dev; no build ficam de fora */
      .filter((p) => !p.slug.startsWith('_') || process.env.NODE_ENV !== 'production')
      .sort((a, b) => b.n.localeCompare(a.n))
  }
}
