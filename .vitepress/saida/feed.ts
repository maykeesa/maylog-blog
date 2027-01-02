import fs from 'node:fs'
import path from 'node:path'
import { createMarkdownRenderer, type SiteConfig } from 'vitepress'
import type { Plugin } from 'vite'
import { readContent } from '../leitura/readContent'
import { readPost } from '../leitura/readPost'
import { bilheteFiles, readBilhetes } from '../leitura/readBilhetes'
import { comeco, semImagens } from '../theme/lib/bilheteTexto'
import { renderBilhete } from './bilhetes'
import { plain } from '../theme/data/plainText'
import { midiaResto, TIPOS, type Midia } from '../theme/lib/midias'

const site = readContent()

/*
  Feeds dos posts, com o texto completo:
    /feed.json     /feed.xml       → os posts
    /bilhetes.xml                  → os bilhetes, à parte, para não encher quem assina os textos
  O RSS 2.0 é o selo principal do rodapé (o formato que todo leitor de feed entende); o JSON Feed 1.1 vem ao lado.
  No build eles viram arquivos; no modo dev são gerados na hora.
*/

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
const base = () => site.url.replace(/\/$/, '')

interface Item {
  url: string
  id?: string // só quando não é o próprio endereço
  title: string
  summary: string
  html: string
  date: Date
  tags: string[]
}

function siteConfig(): SiteConfig {
  return (globalThis as unknown as { VITEPRESS_CONFIG: SiteConfig }).VITEPRESS_CONFIG
}

async function loadItems(): Promise<Item[]> {
  const config = siteConfig()
  const md = await createMarkdownRenderer(config.srcDir, config.markdown, config.site.base, config.logger)
  const postsDir = path.join(config.srcDir, 'conteudo/posts')
  if (!fs.existsSync(postsDir)) return []
  return fs
    .readdirSync(postsDir)
    .filter((f) => !f.startsWith('_') && fs.existsSync(path.join(postsDir, f, 'index.md')))
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 30)
    .flatMap((folder) => {
      const { campos, content } = readPost(path.join(postsDir, folder, 'index.md'))
      const { data, tema, tags } = campos
      /* sem data válida o build nem chega aqui (checkPosts.ts); no modo dev o post só fica fora do feed */
      if (!data) return []
      return {
        url: `${base()}/posts/${folder}/`,
        title: campos.titulo ?? folder,
        summary: campos.subtitulo ?? campos.resumo ?? '',
        html: md.render(content, { relativePath: `posts/${folder}/index.md` }),
        date: new Date(`${data}T12:00:00Z`),
        tags: tema ? [tema, ...tags] : tags
      }
    })
}

/* mídias citadas, como lista embaixo do texto */
function midiasHtml(midias: Midia[]): string {
  if (!midias.length) return ''
  const itens = midias.map((m) => {
    const titulo = m.link ? `<a href="${esc(m.link)}">${esc(m.titulo)}</a>` : esc(m.titulo)
    return `<li>${TIPOS[m.tipo]}: ${titulo}${esc(midiaResto(m))}</li>`
  })
  return `<ul>${itens.join('')}</ul>`
}

/* a hora do nome do arquivo é a de Brasília */
async function loadBilhetes(): Promise<Item[]> {
  const config = siteConfig()
  const md = await createMarkdownRenderer(config.srcDir, config.markdown, config.site.base, config.logger)
  return Promise.all(
    readBilhetes(bilheteFiles(config.srcDir))
      .slice(0, 50)
      .map(async (b) => {
        const resumo = plain(semImagens(b.texto)) || b.imagens[0]?.alt || 'imagem'
        return {
          url: `${base()}/bilhetes/${b.id}`,
          /* o endereço antigo continua como identificação: quem já assina não recebe tudo de novo */
          id: `${base()}/bilhetes#${b.id}`,
          title: comeco(resumo, 70),
          summary: '',
          html: (await renderBilhete(md, b, base())) + midiasHtml(b.midias),
          date: new Date(`${b.data}T${b.hora}:00-03:00`),
          tags: []
        }
      })
  )
}

function toJson(items: Item[]): string {
  return JSON.stringify(
    {
      version: 'https://jsonfeed.org/version/1.1',
      title: site.nome,
      home_page_url: `${base()}/`,
      feed_url: `${base()}/feed.json`,
      description: site.frase,
      language: 'pt-BR',
      authors: [{ name: site.autor }],
      items: items.map((i) => ({
        id: i.url,
        url: i.url,
        title: i.title,
        summary: i.summary || undefined,
        content_html: i.html,
        date_published: i.date.toISOString(),
        tags: i.tags
      }))
    },
    null,
    2
  )
}

function toXml(items: Item[], canal = { titulo: site.nome, pagina: '/', arquivo: '/feed.xml' }): string {
  const body = items
    .map(
      (i) => `    <item>
      <title>${esc(i.title)}</title>
      <link>${i.url}</link>
      <guid isPermaLink="${!i.id}">${i.id ?? i.url}</guid>
      <pubDate>${i.date.toUTCString()}</pubDate>
${i.tags.map((t) => `      <category>${esc(t)}</category>`).join('\n')}
      <description>${cdata(i.html)}</description>
    </item>`
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(canal.titulo)}</title>
    <link>${base()}${canal.pagina}</link>
    <description>${esc(site.frase)}</description>
    <language>pt-BR</language>
    <atom:link href="${base()}${canal.arquivo}" rel="self" type="application/rss+xml"/>
${body}
  </channel>
</rss>
`
}

const bilhetesXml = async () =>
  toXml(await loadBilhetes(), { titulo: `bilhetes · ${site.nome}`, pagina: '/bilhetes', arquivo: '/bilhetes.xml' })

/* no fim do build: grava os três arquivos */
export async function writeFeed(config: SiteConfig) {
  const items = await loadItems()
  fs.writeFileSync(path.join(config.outDir, 'feed.json'), toJson(items))
  fs.writeFileSync(path.join(config.outDir, 'feed.xml'), toXml(items))
  fs.writeFileSync(path.join(config.outDir, 'bilhetes.xml'), await bilhetesXml())
}

/* no modo dev: responde os feeds na hora, para o botão do rodapé funcionar */
export function feedDevServer(): Plugin {
  return {
    name: 'maylog-feed-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0]
        if (!['/feed.json', '/feed.xml', '/bilhetes.xml'].includes(url)) return next()
        try {
          const corpo = url === '/bilhetes.xml' ? await bilhetesXml() : url === '/feed.json' ? toJson(await loadItems()) : toXml(await loadItems())
          res.setHeader('Content-Type', url === '/feed.json' ? 'application/feed+json; charset=utf-8' : 'application/rss+xml; charset=utf-8')
          res.end(corpo)
        } catch (e) {
          next(e)
        }
      })
    }
  }
}

/* links que avisam os leitores de feed (o RSS primeiro: muitos leitores pegam o primeiro) */
export const feedLinks = (): [string, Record<string, string>][] => [
  ['link', { rel: 'alternate', type: 'application/rss+xml', title: `${site.nome} (rss)`, href: '/feed.xml' }],
  ['link', { rel: 'alternate', type: 'application/feed+json', title: `${site.nome} (json)`, href: '/feed.json' }]
]
