import path from 'node:path'
import { plain } from './plainText'
import { readPost } from '../../leitura/readPost'

/*
  Texto completo de cada post, só para a busca.
  Fica separado da lista de posts para não pesar todas as páginas: o site só baixa
  este arquivo quando alguém usa o campo de busca (ver composables/useSearchText.ts).
*/

declare const data: Record<string, string>
export { data }

export default {
  watch: ['../../../conteudo/posts/*/index.md'],
  load(files: string[]): Record<string, string> {
    const out: Record<string, string> = {}
    for (const file of files) {
      const folder = path.basename(path.dirname(file))
      if (folder.startsWith('_')) continue
      const n = (folder.match(/^(\d+)-/) || [])[1] || '000'
      out[n] = plain(readPost(file).content)
    }
    return out
  }
}
