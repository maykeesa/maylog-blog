import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readPost } from '../../.vitepress/leitura/readPost'

/*
  Cria uma página em /en/posts/<pasta> para cada post.
  Usa o index.en.md quando existe; senão mostra o texto em português (com um aviso na página).
*/
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const postsDir = path.join(root, 'conteudo/posts')

/* imagens com caminho relativo apontam para a pasta original do post */
function fixImages(body: string, folder: string) {
  return body.replace(/(!\[[^\]]*\]\()(?!https?:|\/)(\.\/)?([^)]+\))/g, `$1/conteudo/posts/${folder}/$3`)
}

export default {
  watch: ['../../conteudo/posts/*/index.md', '../../conteudo/posts/*/index.en.md'],
  paths() {
    if (!fs.existsSync(postsDir)) return []
    return fs
      .readdirSync(postsDir)
      .filter((folder) => !folder.startsWith('_') && fs.existsSync(path.join(postsDir, folder, 'index.md')))
      .map((folder) => {
        const enFile = path.join(postsDir, folder, 'index.en.md')
        const hasEn = fs.existsSync(enFile)
        const { content } = readPost(hasEn ? enFile : path.join(postsDir, folder, 'index.md'))
        /* sem tradução, o texto em português leva uma marca para os títulos das caixas ficarem em português */
        const body = fixImages(content, folder)
        return { params: { slug: folder, ptOnly: !hasEn }, content: hasEn ? body : `<!-- maylog:pt -->

${body}` }
      })
  }
}
