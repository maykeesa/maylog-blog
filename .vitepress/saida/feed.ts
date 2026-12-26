import fs from 'node:fs'
import path from 'node:path'
import { createMarkdownRenderer, type SiteConfig } from 'vitepress'
import type { Plugin } from 'vite'
import { readContent } from '../leitura/readContent'
import { readPost } from '../leitura/readPost'
import { bilheteFiles, readBilhetes } from '../leitura/readBilhetes'
import { semImagens } from '../theme/lib/bilheteTexto'
import { renderBilhete } from './bilhetes'
import { plain } from '../theme/data/plainText'
import { midiaResto, TIPOS, type Midia } from '../theme/lib/midias'

const site = readContent()

/*
  Feeds dos posts, com o texto completo:
    /feed.json     /feed.xml       → posts em português
    /en/feed.json  /en/feed.xml    → só os posts que têm versão em inglês (index.en.md)
    /bilhetes.xml                  → os bilhetes, à parte, para não encher quem assina os textos
  O RSS 2.0 é o selo principal do rodapé (o formato que todo leitor de feed entende); o JSON Feed 1.1 vem ao lado.
  No build eles viram arquivos; no modo dev são gerados na hora.
*/

type Lang = 'pt' | 'en'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
const base = () => site.url.replace(/\/$/, '')

interface Item {
  url: string
  title: string
  summary: string
  html: string
  date: Date
  tags: string[]
}

function siteConfig(): SiteConfig {
  return (globalThis as unknown as { VITEPRESS_CONFIG: SiteConfig }).VITEPRESS_CONFIG
}

async function loadItems(lang: Lang): Promise<Item[]> {
  const config = siteConfig()
  const md = await createMarkdownRenderer(config.srcDir, config.markdown, config.site.base, config.logger)
  const postsDir = path.join(config.srcDir, 'conteudo/posts')
  if (!fs.existsSync(postsDir)) return []
  return fs
    .readdirSync(postsDir)
    .filter((f) => !f.startsWith('_') && fs.existsSync(path.join(postsDir, f, 'index.md')))
    .filter((f) => lang === 'pt' || fs.existsSync(path.join(postsDir, f, 'index.en.md')))
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 30)
    .flatMap((folder) => {
      const pt = readPost(path.join(postsDir, folder, 'index.md'))
      const src = lang === 'en' ? readPost(path.join(postsDir, folder, 'index.en.md')) : pt
      const { data, tema, tags } = pt.campos
      /* sem data válida o build nem chega aqui (checkPosts.ts); no modo dev o post só fica fora do feed */
      if (!data) return []
      return {
        url: lang === 'en' ? `${base()}/en/posts/${folder}` : `${base()}/posts/${folder}/`,
        title: src.campos.titulo ?? pt.campos.titulo ?? folder,
        summary: src.campos.subtitulo ?? pt.campos.subtitulo ?? src.campos.resumo ?? pt.campos.resumo ?? '',
        html: md.render(src.content, { relativePath: `posts/${folder}/index.md` }),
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
    return `<li>${TIPOS[m.tipo].pt}: ${titulo}${esc(midiaResto(m, 'pt'))}</li>`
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
          url: `${base()}/bilhetes#${b.id}`,
          title: resumo.length > 70 ? resumo.slice(0, 70).replace(/\s+\S*$/, '') + '…' : resumo,
          summary: '',
          html: (await renderBilhete(md, b, base())) + midiasHtml(b.midias),
          date: new Date(`${b.data}T${b.hora}:00-03:00`),
          tags: []
        }
      })
  )
}

function toJson(items: Item[], lang: Lang): string {
  const prefix = lang === 'en' ? '/en' : ''
  return JSON.stringify(
    {
      version: 'https://jsonfeed.org/version/1.1',
      title: site.nome,
      home_page_url: `${base()}${prefix}/`,
      feed_url: `${base()}${prefix}/feed.json`,
      description: lang === 'en' ? site.fraseEn : site.frase,
      language: lang === 'en' ? 'en' : 'pt-BR',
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

function toXml(items: Item[], lang: Lang, canal = { titulo: site.nome, pagina: '/', arquivo: '/feed.xml' }): string {
  const prefix = lang === 'en' ? '/en' : ''
  const body = items
    .map(
      (i) => `    <item>
      <title>${esc(i.title)}</title>
      <link>${i.url}</link>
      <guid isPermaLink="true">${i.url}</guid>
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
    <link>${base()}${prefix}${canal.pagina}</link>
    <description>${esc(lang === 'en' ? site.fraseEn : site.frase)}</description>
    <language>${lang === 'en' ? 'en' : 'pt-BR'}</language>
    <atom:link href="${base()}${prefix}${canal.arquivo}" rel="self" type="application/rss+xml"/>
${body}
  </channel>
</rss>
`
}

const bilhetesXml = async () =>
  toXml(await loadBilhetes(), 'pt', { titulo: `bilhetes · ${site.nome}`, pagina: '/bilhetes', arquivo: '/bilhetes.xml' })

/* no fim do build: grava os cinco arquivos */
export async function writeFeed(config: SiteConfig) {
  for (const lang of ['pt', 'en'] as const) {
    const items = await loadItems(lang)
    const dir = lang === 'en' ? path.join(config.outDir, 'en') : config.outDir
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'feed.json'), toJson(items, lang))
    fs.writeFileSync(path.join(dir, 'feed.xml'), toXml(items, lang))
  }
  fs.writeFileSync(path.join(config.outDir, 'bilhetes.xml'), await bilhetesXml())
}

/* no modo dev: responde os feeds na hora, para o botão do rodapé funcionar */
export function feedDevServer(): Plugin {
  const routes: Record<string, { lang: Lang; json: boolean }> = {
    '/feed.json': { lang: 'pt', json: true },
    '/feed.xml': { lang: 'pt', json: false },
    '/en/feed.json': { lang: 'en', json: true },
    '/en/feed.xml': { lang: 'en', json: false }
  }
  return {
    name: 'maylog-feed-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0]
        const route = routes[url]
        if (!route && url !== '/bilhetes.xml') return next()
        try {
          if (!route) {
            res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
            return res.end(await bilhetesXml())
          }
          const items = await loadItems(route.lang)
          res.setHeader('Content-Type', route.json ? 'application/feed+json; charset=utf-8' : 'application/rss+xml; charset=utf-8')
          res.end(route.json ? toJson(items, route.lang) : toXml(items, route.lang))
        } catch (e) {
          next(e)
        }
      })
    }
  }
}

/* links que avisam os leitores de feed, conforme o idioma da página (o RSS primeiro: muitos leitores pegam o primeiro) */
export function feedLinks(isEn: boolean): [string, Record<string, string>][] {
  const prefix = isEn ? '/en' : ''
  return [
    ['link', { rel: 'alternate', type: 'application/rss+xml', title: `${site.nome} (rss)`, href: `${prefix}/feed.xml` }],
    ['link', { rel: 'alternate', type: 'application/feed+json', title: `${site.nome} (json)`, href: `${prefix}/feed.json` }]
  ]
}
