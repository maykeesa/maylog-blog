import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitepress'
import { readContent } from './leitura/readContent'
import { createCssVariablesTheme } from 'shiki'
import footnote from 'markdown-it-footnote'
import { ditherBanners } from './saida/banners'
import { bilheteImagesDev, writeBilheteImages } from './saida/bilhetes'
import { checkPosts } from './leitura/checkPosts'
import { feedDevServer, writeFeed } from './saida/feed'
import { painelDev } from './saida/painelDev'
import { ogHead, pageInfo, writeOgImages } from './saida/og'
import { telaInicial } from './saida/telaInicial'
import { recuperar } from './saida/recuperar'
import { writeStatic404 } from './saida/static404'
import { codeTitle } from './markdown/codeTitle'
import { containerLabels } from './markdown/containerLabels'
import { imageDimensions } from './markdown/imageSize'
import { figures } from './markdown/figures'

const site = readContent()

/* Aplica o tema salvo antes da página aparecer, para não piscar no tema errado. */
const themeBootstrap = `(function () {
  try {
    var t = localStorage.getItem('maylog-theme');
    if (t !== 'white' && t !== 'dark' && t !== 'sepia') {
      t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'white';
    }
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'white');
  }
  /* tamanho da página: escolha salva ou automático pela largura da tela (useZoom.ts) */
  try {
    var z = localStorage.getItem('maylog-zoom');
    var w = window.screen.width;
    var f = z === '100' ? 1 : z === '110' ? 1.1 : z === '125' ? 1.25 : (w >= 2400 ? 1.25 : w >= 2100 ? 1.1 : 1);
    if (f !== 1) document.documentElement.style.zoom = String(f);
  } catch (e) {}
  /* seções que o leitor abriu ou fechou já aparecem como ele deixou (Section.vue remove este estilo ao montar) */
  try {
    var closed = JSON.parse(localStorage.getItem('maylog-closed') || '{}') || {};
    var css = '';
    for (var id in closed) {
      if (!/^[a-z0-9-]+$/.test(id)) continue;
      css += '#sec-' + id + '{display:' + (closed[id] ? 'none' : 'block') + '!important}';
      css += '[aria-controls="sec-' + id + '"] .chev{font-size:0}';
      css += '[aria-controls="sec-' + id + '"] .chev::before{content:"' + (closed[id] ? '▸' : '▾') + '";font-size:12px}';
    }
    if (css) {
      var st = document.createElement('style');
      st.id = 'maylog-closed-css';
      st.textContent = css;
      document.head.appendChild(st);
    }
  } catch (e) {}
})();`

/* Destaque de código com variáveis CSS: as cores vêm dos tokens --c-* de cada tema. */
const codeTheme = createCssVariablesTheme({
  name: 'maylog',
  variablePrefix: '--shiki-',
  variableDefaults: {},
  fontStyle: true
})

export default defineConfig({
  lang: 'pt-BR',
  title: 'maylog',
  description: 'registros sobre o que der vontade de escrever.',
  cleanUrls: true,
  appearance: false,
  /* rascunhos (conteudo/posts/_algo/) abrem no npm run dev, mas não viram página no site publicado;
     _index.md é a alteração em rascunho de um registro, que só o painel lê */
  srcExclude: ['README.md', 'TODO.md', 'conteudo/bilhetes/**', '**/index.en.md', 'conteudo/posts/*/_index.md', ...(process.env.NODE_ENV === 'production' ? ['conteudo/posts/_*/**'] : [])],
  /* os textos ficam juntos em conteudo/, e o endereço continua /posts/<pasta>/ (os comentários dependem dele) */
  rewrites: { 'conteudo/posts/:slug/index.md': 'posts/:slug/index.md' },
  locales: {
    root: { label: 'pt', lang: 'pt-BR' },
    en: { label: 'en', lang: 'en', link: '/en/', description: 'notes on whatever feels worth writing.' }
  },
  vite: {
    plugins: [checkPosts(), ditherBanners(), feedDevServer(), bilheteImagesDev(), painelDev()]
  },
  markdown: {
    theme: codeTheme,
    lineNumbers: true,
    /* imagens do texto só carregam quando o leitor chega perto delas */
    image: { lazyLoading: true },
    /* títulos padrão dos blocos ::: tip / info / warning / danger / details */
    container: {
      tipLabel: 'dica',
      infoLabel: 'info',
      warningLabel: 'atenção',
      dangerLabel: 'perigo',
      detailsLabel: 'detalhes'
    },
    config(md) {
      md.use(footnote)
      md.use(codeTitle)
      md.use(containerLabels)
      md.use(imageDimensions, process.cwd())
      md.use(figures)
    }
  },
  /* mapa do site para buscadores (usa o domínio do conteudo/site.yml) */
  sitemap: {
    hostname: site.url.replace(/\/$/, '') + '/',
    /* o painel não é para leitores */
    transformItems: (items) => items.filter((i) => i.url !== 'admin')
  },
  async buildEnd(config) {
    await writeFeed(config)
    await writeBilheteImages(config)
    await writeOgImages(config)
    writeStatic404(config)
    fs.writeFileSync(
      path.join(config.outDir, 'robots.txt'),
      `User-agent: *\nAllow: /\n\nSitemap: ${site.url.replace(/\/$/, '')}/sitemap.xml\n`
    )
  },
  /* título da aba e descrição vêm do post (titulo e subtitulo), nos dois idiomas */
  transformPageData(pageData) {
    /* post criado com o npm run dev já ligado: o VitePress ainda não o conhece em "rewrites" e o trataria como página comum */
    pageData.relativePath = pageData.relativePath.replace(/^conteudo\/posts\//, 'posts/')
    const info = pageInfo(pageData.relativePath, pageData.params)
    const t = info.title ?? pageData.frontmatter.titulo
    if (t) pageData.title = String(t)
    if (info.description) pageData.description = info.description
  },
  /* prévia do link ao compartilhar (Open Graph), e o ícone e o nome na tela inicial do celular */
  transformHead: (ctx) => [...ogHead(ctx), ...telaInicial(ctx.pageData.relativePath)],
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap'
      }
    ],
    ['script', {}, recuperar],
    ['script', {}, themeBootstrap]
  ]
})
