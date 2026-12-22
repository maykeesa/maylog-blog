import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { checkContent } from './readContent'
import { readPost } from './readPost'

/*
  Confere o topo dos posts e o conteudo.yml e diz em qual arquivo está o problema.
    - valor desconhecido (foco, contraste, previa.imagem): só avisa, e vale o padrão
    - data faltando ou inválida, ou imagem com % no nome: na publicação para o build; no npm run dev só avisa
  Rascunhos (pastas com _) nunca param o build.
*/

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

/* imagens citadas no post com % no nome: o Vite não consegue publicar arquivos assim */
function badImageNames(dir: string): string[] {
  const texts = ['index.md', 'index.en.md'].map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f))
  const all = texts.map((f) => fs.readFileSync(f, 'utf8')).join('\n')
  return fs
    .readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((f) => path.basename(f))
    .filter((f) => f.includes('%') && (all.includes(f) || all.includes(encodeURI(f))))
}

function check(root: string): { avisos: string[]; erros: string[] } {
  const avisos: string[] = []
  const erros: string[] = []
  try {
    avisos.push(...checkContent().map((a) => `[maylog] conteudo.yml: ${a}`))
  } catch (e) {
    erros.push(message(e))
  }
  const postsDir = path.join(root, 'posts')
  for (const dir of fs.existsSync(postsDir) ? fs.readdirSync(postsDir) : []) {
    const file = path.join(postsDir, dir, 'index.md')
    if (!fs.existsSync(file)) continue
    const problems = dir.startsWith('_') ? avisos : erros
    try {
      const post = readPost(file)
      avisos.push(...post.avisos.map((a) => `[maylog] posts/${dir}: ${a}`))
      for (const name of badImageNames(path.join(postsDir, dir))) {
        problems.push(`[maylog] posts/${dir}: a imagem "${name}" tem % no nome. Renomeie sem o %`)
      }
      if (post.erro) problems.push(`[maylog] posts/${dir}: ${post.erro}`)
    } catch (e) {
      problems.push(message(e))
    }
  }
  return { avisos, erros }
}

export function checkPosts(): Plugin {
  let root = process.cwd()
  let build = false
  /* o build passa por aqui duas vezes, e o dev a cada arquivo salvo: só mostra o que mudou */
  let shown = ''
  function run() {
    const { avisos, erros } = check(root)
    if (build && erros.length) throw new Error(erros.join('\n'))
    const all = [...erros, ...avisos].join('\n')
    if (all && all !== shown) console.warn(all)
    shown = all
  }
  return {
    name: 'maylog-check-posts',
    configResolved(c) {
      root = c.root
      build = c.command === 'build'
    },
    buildStart: run,
    configureServer(server) {
      const onChange = (file: string) => {
        const rel = path.relative(root, file).replace(/\\/g, '/')
        if (rel === 'conteudo.yml' || /^posts\/[^/]+\/index\.md$/.test(rel)) run()
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
    }
  }
}
