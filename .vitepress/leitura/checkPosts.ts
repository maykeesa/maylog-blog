import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { checkContent } from './readContent'
import { readPost } from './readPost'
import { serieId } from '../theme/lib/serieId'
import { semImagens } from '../theme/lib/bilheteTexto'
import { bilheteFiles, parseBilhete, parseName } from './readBilhetes'

/*
  Confere o topo dos posts e o conteudo/site.yml e diz em qual arquivo está o problema.
    - valor desconhecido (foco, contraste, previa.imagem): só avisa, e vale o padrão
    - série com um post só e nome quase igual ao de outra: só avisa que pode ser erro de digitação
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

/* quantas letras é preciso trocar, pôr ou tirar para uma palavra virar a outra */
function distancia(a: string, b: string): number {
  let linha = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const nova = [i]
    for (let j = 1; j <= b.length; j++) nova[j] = Math.min(linha[j] + 1, nova[j - 1] + 1, linha[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    linha = nova
  }
  return linha[b.length]
}

/* "caderno da solidao" e "cadernos da solidao" devem ser a mesma série; "viagem 1" e "viagem 2", não */
function seriesParecidas(series: Map<string, { nome: string; posts: string[] }>): string[] {
  const semNumero = (s: string) => s.replace(/\d+/g, '#')
  return [...series].flatMap(([id, s]) => {
    if (s.posts.length > 1) return []
    const outra = [...series].find(
      ([o, x]) => o !== id && (x.posts.length > 1 || o < id) && id.length > 4 && distancia(o, id) <= 2 && semNumero(o) !== semNumero(id)
    )
    return outra ? [`[maylog] conteudo/posts/${s.posts[0]}: a série "${s.nome}" só tem este post. Seria "${outra[1].nome}"?`] : []
  })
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
  const series = new Map<string, { nome: string; posts: string[] }>()
  for (const dir of fs.existsSync(postsDir) ? fs.readdirSync(postsDir) : []) {
    const file = path.join(postsDir, dir, 'index.md')
    if (!fs.existsSync(file)) continue
    const problems = dir.startsWith('_') ? avisos : erros
    try {
      const post = readPost(file)
      avisos.push(...post.avisos.map((a) => `[maylog] conteudo/posts/${dir}: ${a}`))
      const { serie } = post.campos
      if (serie) {
        const s = series.get(serieId(serie)) ?? { nome: serie, posts: [] }
        s.posts.push(dir)
        series.set(serieId(serie), s)
      }
      for (const name of badImageNames(path.join(postsDir, dir))) {
        problems.push(`[maylog] conteudo/posts/${dir}: a imagem "${name}" tem % no nome. Renomeie sem o %`)
      }
      if (post.erro) problems.push(`[maylog] conteudo/posts/${dir}: ${post.erro}`)
    } catch (e) {
      problems.push(message(e))
    }
  }
  avisos.push(...seriesParecidas(series))
  const vistos = new Map<string, string>()
  for (const file of bilheteFiles(root)) {
    const nome = path.basename(file)
    const onde = path.relative(root, file).replace(/\\/g, '/')
    const problems = nome.startsWith('_') ? avisos : erros
    const id = parseName(file)?.id
    if (!id) {
      problems.push(`[maylog] ${onde}: o nome precisa ser a data e a hora, como 2026-12-23-2215.md`)
      continue
    }
    /* _X ao lado de X é a alteração em rascunho do mesmo bilhete, não outro bilhete */
    const semMarca = path.join(path.dirname(file), nome.replace(/^_/, ''))
    if (vistos.has(id) && vistos.get(id) !== semMarca) problems.push(`[maylog] ${onde}: já existe outro bilhete nesse mesmo minuto`)
    vistos.set(id, semMarca)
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
