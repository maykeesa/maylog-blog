import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { checkContent } from './readContent'
import { readPost } from './readPost'
import { semImagens } from './readImagens'
import { bilheteFiles, parseBilhete, parseName } from './readBilhetes'

/*
  Confere o topo dos posts e o conteudo/site.yml e diz em qual arquivo está o problema.
    - valor desconhecido (foco, contraste, previa.imagem): só avisa, e vale o padrão
    - bilhete com mais de 500 letras: só avisa que talvez seja um post
    - bilhete sem texto, ou mídia com campo desconhecido ou link incompleto: só avisa
    - bilhete com nome que não vira data e hora, dois no mesmo minuto, topo ilegível ou imagem que falta: na publicação para o build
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
    avisos.push(...checkContent().map((a) => `[maylog] conteudo/site.yml: ${a}`))
  } catch (e) {
    erros.push(message(e))
  }
  const postsDir = path.join(root, 'conteudo/posts')
  for (const dir of fs.existsSync(postsDir) ? fs.readdirSync(postsDir) : []) {
    const file = path.join(postsDir, dir, 'index.md')
    if (!fs.existsSync(file)) continue
    const problems = dir.startsWith('_') ? avisos : erros
    try {
      const post = readPost(file)
      avisos.push(...post.avisos.map((a) => `[maylog] conteudo/posts/${dir}: ${a}`))
      for (const name of badImageNames(path.join(postsDir, dir))) {
        problems.push(`[maylog] conteudo/posts/${dir}: a imagem "${name}" tem % no nome. Renomeie sem o %`)
      }
      if (post.erro) problems.push(`[maylog] conteudo/posts/${dir}: ${post.erro}`)
    } catch (e) {
      problems.push(message(e))
    }
  }
  const vistos = new Set<string>()
  for (const file of bilheteFiles(root)) {
    const nome = path.basename(file)
    const onde = path.relative(root, file).replace(/\\/g, '/')
    const problems = nome.startsWith('_') ? avisos : erros
    const id = parseName(file)?.id
    if (!id) {
      problems.push(`[maylog] ${onde}: o nome precisa ser a data e a hora, como 2026-12-23-2215.md`)
      continue
    }
    if (vistos.has(id)) problems.push(`[maylog] ${onde}: já existe outro bilhete nesse mesmo minuto`)
    vistos.add(id)
    const { texto, avisos: doTopo, erro } = parseBilhete(file)
    avisos.push(...doTopo.map((a) => `[maylog] ${onde}: ${a}`))
    if (erro) problems.push(`[maylog] ${onde}: ${erro}`)
    else if (!texto) avisos.push(`[maylog] ${onde}: está sem texto e não aparece no site`)
    const letras = semImagens(texto).length
    if (letras > 500) avisos.push(`[maylog] ${onde}: tem ${letras} letras. Talvez seja um post`)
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
        if (rel === 'conteudo/site.yml' || /^conteudo\/(posts\/[^/]+\/index|bilhetes\/.+)\.(md|jpe?g|png|webp|gif)$/i.test(rel)) run()
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
    }
  }
}
