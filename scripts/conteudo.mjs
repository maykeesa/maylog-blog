import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/*
  Busca os textos do blog antes do build. Eles ficam em um repositório privado, o maylog-content,
  que ocupa a pasta conteudo/ (posts, bilhetes, cenas e site.yml).
    - Na Vercel, baixa a versão mais nova com a chave de leitura CONTENT_TOKEN.
    - No computador, a pasta é um clone do maylog-content, e este script não mexe nela.
  Se não der para baixar, o build para e o site continua na versão que já está no ar.
*/

const REPO = process.env.CONTENT_REPO || 'https://github.com/maykeesa/maylog-content.git'
const DESTINO = path.resolve('conteudo')
const NOVO = path.resolve('.conteudo-novo')

function parar(motivo) {
  console.error(`[maylog] ${motivo}`)
  process.exit(1)
}

/*
  O site publica as fotos de todas as pastas de posts/. As que só um rascunho usa ficam de fora:
  a pasta inteira dos rascunhos, e as fotos novas de uma alteração que ainda não foi publicada.
*/
function tirarRascunhos(raiz) {
  const posts = path.join(raiz, 'posts')
  for (const pasta of fs.existsSync(posts) ? fs.readdirSync(posts, { withFileTypes: true }) : []) {
    if (!pasta.isDirectory()) continue
    const dir = path.join(posts, pasta.name)
    if (pasta.name.startsWith('_')) {
      fs.rmSync(dir, { recursive: true })
      continue
    }
    const alteracao = path.join(dir, '_index.md')
    if (!fs.existsSync(alteracao)) continue
    fs.rmSync(alteracao)
    const noAr = ['index.md', 'index.en.md'].map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
    for (const f of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      const nome = path.basename(f)
      if (/\.(jpe?g|png|webp|gif)$/i.test(nome) && !noAr.includes(nome) && !noAr.includes(encodeURI(nome))) fs.rmSync(path.join(dir, f))
    }
  }
}

if (process.env.VERCEL) {
  const token = process.env.CONTENT_TOKEN?.trim()
  if (!token) parar('falta a variável CONTENT_TOKEN na Vercel, a chave de leitura do maylog-content.')
  /* a chave vai por variável de ambiente, para não aparecer no comando nem nos registros */
  const env = {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `Authorization: Basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`
  }
  fs.rmSync(NOVO, { recursive: true, force: true })
  try {
    execFileSync('git', ['clone', '--quiet', '--depth=1', '--branch=main', REPO, NOVO], { env, stdio: 'inherit' })
  } catch {
    parar('não deu para baixar o maylog-content. Confira se a chave CONTENT_TOKEN ainda vale e tem acesso a ele.')
  }
  if (!fs.existsSync(path.join(NOVO, 'site.yml'))) parar('o maylog-content foi baixado, mas está sem o site.yml.')
  fs.rmSync(path.join(NOVO, '.git'), { recursive: true, force: true })
  tirarRascunhos(NOVO)
  fs.rmSync(DESTINO, { recursive: true, force: true })
  fs.renameSync(NOVO, DESTINO)
  console.log('[maylog] textos baixados do maylog-content')
} else if (!fs.existsSync(path.join(DESTINO, 'site.yml'))) {
  parar('a pasta conteudo/ está vazia. Baixe os textos com: git clone git@github.com:maykeesa/maylog-content.git conteudo')
}
