import type { HeadConfig } from 'vitepress'

/*
  Ícone da aba e, no celular, ícone, nome e página de abertura de quem coloca o maylog na tela inicial (public/*.webmanifest).
  O painel tem os seus, então dá para ter os dois lado a lado. O "scope" dele é o site todo, senão
  a volta do login pelo GitHub abriria com as barras do navegador.
  Só no site publicado: o npm run dev não usa o transformHead, e lá o ícone da aba vem do Layout.vue.
*/
export function telaInicial(pagina: string): HeadConfig[] {
  const painel = pagina === 'admin.md'
  return [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: painel ? '/painel-favicon.svg' : '/favicon.svg' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: painel ? '/painel-favicon-32.png' : '/favicon-32.png' }],
    ['link', { rel: 'manifest', href: painel ? '/painel.webmanifest' : '/site.webmanifest' }],
    ['link', { rel: 'apple-touch-icon', href: painel ? '/painel-touch-icon.png' : '/apple-touch-icon.png' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: painel ? 'painel' : 'maylog' }]
  ]
}
