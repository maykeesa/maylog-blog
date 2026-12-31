<script setup lang="ts">
import { Content, withBase } from 'vitepress'
import { useCurrentPost } from '../composables/usePosts'
import SerieBox from '../components/SerieBox.vue'
import SerieNav from '../components/SerieNav.vue'
import PostToc from '../components/PostToc.vue'
import RelatedPosts from '../components/RelatedPosts.vue'
import BannerArt from '../components/BannerArt.vue'
import ShareBar from '../components/ShareBar.vue'
import Wordmark from '../components/Wordmark.vue'
import Comments from '../components/Comments.vue'
import { data as site } from '../data/site.data'
import { computed } from 'vue'
import { bannerOf } from '../lib/banners'
import { t } from '../lib/textos'

const { post, newer, older } = useCurrentPost()
const banner = computed(() => (post.value ? bannerOf(post.value) : undefined))

/* só aparece no papel (styles/print.css) */
const endereco = computed(() => (site.url.replace(/^https?:\/\//, '').replace(/\/$/, '') + post.value?.url).replace(/\/$/, ''))

/* link para os arquivos já filtrados (ex.: /arquivos?tag=java) */
const archiveLink = (key: 'tag' | 'tema', value: string) => withBase(`${'/arquivos'}?${key}=${encodeURIComponent(value)}`)
</script>

<template>
  <article v-if="post" class="post">
    <Wordmark class="so-papel" />
    <div class="meta">
      <span>{{ t('post.n') }} {{ post.n }}</span>
      <template v-if="post.inicioLog">
        <span>{{ t('post.start') }} {{ post.inicioLog }}</span>
        <span>{{ t('post.published') }} {{ post.dataLog }}</span>
      </template>
      <span v-else>{{ post.dataLog }}</span>
      <span>{{ t('post.topic') }} <a class="meta-link" :href="archiveLink('tema', post.tema)">{{ post.tema }}</a></span>
      <span>{{ post.minutos }} {{ t('post.read') }}</span>
    </div>
    <h1>{{ post.titulo }}</h1>
    <p v-if="post.subtitulo" class="dek">{{ post.subtitulo }}</p>
    <p v-if="post.tags.length" class="post-tags">
      <span class="post-tags-h">{{ t('post.tags') }}</span>
      <a v-for="tg in post.tags" :key="tg" :href="archiveLink('tag', tg)">#{{ tg }}</a>
    </p>

    <figure v-if="banner?.dither" class="post-banner">
      <BannerArt :src="banner.dither" :original="banner.original" :alt="post.titulo" />
      <figcaption>{{ t('post.banner') }}</figcaption>
    </figure>

    <SerieBox v-if="post.serieId" :post="post" />

    <PostToc :title="post.titulo" />

    <div class="post-body">
      <Content />
    </div>
    <p class="so-papel endereco">{{ endereco }}</p>

    <SerieNav v-if="post.serieId" :post="post" />

    <ShareBar :post="post" />

    <RelatedPosts :post="post" />

    <Comments v-if="site.comentarios.ativo && post.comentarios" :key="post.slug" :slug="post.slug" />

    <nav class="pager" aria-label="Entradas">
      <a v-if="older" :href="withBase(older.url)">← {{ older.n }} {{ older.titulo }}</a>
      <a :href="withBase('/')">{{ t('post.back') }}</a>
      <a v-if="newer" :href="withBase(newer.url)">{{ newer.n }} {{ newer.titulo }} →</a>
    </nav>
  </article>
</template>

<style>
.meta-link,
.meta-link:visited {
  color: inherit;
}
.meta-link:hover {
  color: var(--link);
}
.post-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-family: var(--mono);
  font-size: 13px;
  margin: 0 0 28px;
}
/* logo abaixo do subtítulo: encosta mais nele */
.dek + .post-tags {
  margin-top: -16px;
}
.post-tags-h {
  color: var(--muted);
}
.meta {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 40px;
}
.post h1 {
  font-weight: 600;
  font-size: 38px;
  line-height: 1.15;
  letter-spacing: -0.015em;
  margin: 10px 0 8px;
  text-wrap: balance;
}
.post .dek {
  font-style: italic;
  color: var(--muted);
  font-size: 20px;
  margin: 0 0 28px;
}
.post-banner .banner {
  border-radius: 4px;
}
.post-banner {
  margin: 0 0 32px;
}
.post-banner figcaption {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
  margin-top: 6px;
}
/* título de seção: grande, em serifa como o título do post, com o "##" pequeno à frente */
.post-body h2 {
  font-family: var(--serif);
  font-size: 27px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
  margin: 2.4em 0 0.7em;
  text-wrap: balance;
  scroll-margin-top: 84px;
}
.post-body h2::before {
  content: '## ';
  font-family: var(--mono);
  font-size: 0.55em;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--muted);
  vertical-align: 0.25em;
}
.post-body h3 {
  font-family: var(--mono);
  font-size: 14px;
  font-weight: 500;
  margin: 28px 0 6px;
}
.post-body h3::before {
  content: '### ';
  color: var(--muted);
}
.post-body .header-anchor {
  display: none;
}
.post-body p {
  margin: 0 0 1.1em;
}
/* o VitePress envolve o texto em duas div; a capitular vai no primeiro parágrafo,
   mesmo que o texto comece por uma ou mais imagens */
.post-body > div > div > p:nth-child(1 of :not(figure))::first-letter {
  font-family: var(--mono);
  font-weight: 700;
  float: left;
  font-size: 3.1em;
  line-height: 0.9;
  margin: 6px 8px 0 0;
}
.post-body blockquote {
  margin: 1.6em 0;
  padding: 0 0 0 18px;
  border-left: 3px double var(--ink);
  font-style: italic;
}
.post-body blockquote p {
  margin: 0;
}
.post-body ul,
.post-body ol {
  padding-left: 1.4em;
  margin: 0 0 1.1em;
}
.post-body ul li::marker {
  content: '•  ';
  color: var(--muted);
}
/* subníveis: ponto vazado e depois quadradinho */
.post-body ul ul > li::marker {
  content: '◦  ';
}
.post-body ul ul ul > li::marker {
  content: '▪  ';
}
.post-body ol li::marker {
  color: var(--muted);
  font-family: var(--mono);
  font-size: 0.85em;
}
.post-body img {
  display: block;
  border: 1px solid var(--rule);
  border-radius: 4px;
  /* com largura e altura anotadas, a imagem encolhe na proporção certa para caber na coluna */
  height: auto;
}
/* imagem com legenda (figures.ts): solta do texto, centralizada, com a legenda colada embaixo */
.post-body figure {
  margin: 2.4em 0;
  text-align: center;
}
.post-body figure img {
  margin: 0 auto;
}
.post-body h2 + figure {
  margin-top: 0.4em;
}
.post-body figcaption {
  font-size: 15px;
  line-height: 1.45;
  color: var(--muted);
  margin: 10px auto 0;
  max-width: 34em;
  text-wrap: balance;
}
.post-body :not(pre) > code {
  font-family: var(--mono);
  font-size: 0.82em;
  background: var(--bar);
  border: 1px solid var(--rule);
  padding: 1px 4px;
}
.post-body hr {
  border: 0;
  border-top: 3px double var(--rule);
  margin: 2em 0;
}
.post-body table {
  border-collapse: collapse;
  font-family: var(--mono);
  font-size: 13px;
  display: block;
  overflow-x: auto;
  margin: 0 0 1.1em;
}
.post-body th,
.post-body td {
  border: 1px solid var(--rule);
  padding: 4px 8px;
  text-align: left;
}
.post-body th {
  background: var(--bar);
  font-weight: 500;
}

.post-body h4 {
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
  margin: 24px 0 4px;
}
.post-body h4::before {
  content: '#### ';
}
.post-body kbd {
  font-family: var(--mono);
  font-size: 0.75em;
  border: 1px solid var(--rule);
  border-bottom-width: 2px;
  padding: 0 5px;
  background: var(--bg);
}
.post-body mark {
  background: var(--sel);
  color: inherit;
  padding: 0 2px;
}
.post-body s {
  color: var(--muted);
}

/* blocos especiais: ::: tip, info, warning, danger, details */
.post-body .custom-block {
  margin: 1.6em 0;
  padding: 10px 14px 12px;
  border: 1px solid var(--rule);
  background: var(--bar);
  font-size: 16px;
  line-height: 1.6;
}
.post-body .custom-block p {
  margin: 0 0 0.6em;
}
.post-body .custom-block p:last-child {
  margin-bottom: 0;
}
.post-body .custom-block-title {
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.post-body .custom-block-title::before {
  content: '▸ ';
}
.post-body .custom-block.tip .custom-block-title::before {
  content: '✦ ';
}
.post-body .custom-block.warning {
  background: var(--sel);
  border-color: var(--ink);
}
.post-body .custom-block.warning .custom-block-title::before {
  content: '! ';
}
.post-body .custom-block.danger {
  background: var(--bg);
  border: 3px double var(--ink);
}
.post-body .custom-block.danger .custom-block-title::before {
  content: '× ';
}
.post-body details.custom-block {
  background: var(--bg);
}
.post-body details.custom-block > summary {
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  list-style: none;
}
.post-body details.custom-block > summary::-webkit-details-marker {
  display: none;
}
.post-body details.custom-block > summary::before {
  content: '▸ ';
}
.post-body details.custom-block[open] > summary::before {
  content: '▾ ';
}
.post-body details.custom-block[open] > summary {
  margin-bottom: 8px;
}
.post-body .custom-block :not(pre) > code {
  background: var(--bg);
}
.post-body .custom-block.warning :not(pre) > code {
  background: var(--bg);
}

/* destaque do ponto de chegada (sumário e notas): fundo amarelo que some aos poucos */
.post-body .arrived {
  border-radius: 3px;
  animation: arrived 1.8s ease-out;
}
@keyframes arrived {
  0%,
  35% {
    background-color: var(--sel);
    box-shadow: 0 0 0 6px var(--sel);
  }
  100% {
    background-color: transparent;
    box-shadow: 0 0 0 6px transparent;
  }
}

/* notas de rodapé */
.post-body .footnote-ref a {
  font-family: var(--mono);
  font-size: 11px;
  text-decoration: none;
}
.post-body .footnotes-sep {
  display: none;
}
.post-body .footnotes {
  font-size: 15px;
  color: var(--muted);
  border-top: 1px solid var(--rule);
  margin-top: 40px;
  padding-top: 12px;
}
.post-body .footnotes-list {
  padding-left: 1.4em;
  margin: 0;
}
.post-body .footnote-backref {
  text-decoration: none;
}

.pager {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-family: var(--mono);
  font-size: 13px;
  margin-top: 32px;
  padding-top: 14px;
  border-top: 3px double var(--rule);
}
@media (max-width: 560px) {
  .post h1 {
    font-size: 30px;
  }
  .post-body h2 {
    font-size: 23px;
  }
}
</style>
