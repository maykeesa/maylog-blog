<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { THEMES, useTheme } from '../composables/useTheme'
import { ZOOM_CHOICES, useZoom } from '../composables/useZoom'
import { t } from '../lib/textos'
import { data as site } from '../data/site.data'
import { data as bilhetes } from '../data/bilhetes.data'
import Wordmark from './Wordmark.vue'

const { since } = defineProps<{ since?: string }>()
const { theme, setTheme } = useTheme()
const { choice: zoom, setZoom, autoPercent } = useZoom()
const { frontmatter } = useData()

const topText = computed(() => (since ? `${t('weblog')} · ${t('since')} ${since}` : t('weblog')))

/* qual item do menu está ativo */
const current = computed(() => {
  const layout = frontmatter.value.layout
  if (layout === 'home') return 'log'
  if (layout === 'bilhetes') return 'bilhetes'
  if (layout === 'arquivo') return 'arquivos'
  if (layout === 'sobre') return 'sobre'
  return ''
})

const nav = computed(() => [
  { key: 'log', label: t('nav.log'), href: '/' },
  /* só entra no menu depois do primeiro bilhete */
  ...(bilhetes.length ? [{ key: 'bilhetes', label: t('nav.bilhetes'), href: '/bilhetes' }] : []),
  { key: 'arquivos', label: t('nav.arquivos'), href: '/arquivos' },
  { key: 'sobre', label: t('nav.sobre'), href: '/sobre' }
])

</script>

<template>
  <div class="top">
    <span class="top-txt">{{ topText }}</span>
    <div class="top-ctl">
      <div class="themes" role="group" :aria-label="t('aria.theme')">
        <button v-for="th in THEMES" :key="th" type="button" :aria-pressed="theme === th" @click="setTheme(th)">{{ th }}</button>
      </div>
      <span class="ctl-sep zoom-only" aria-hidden="true">|</span>
      <div class="zoom zoom-only" role="group" :aria-label="t('aria.zoom')">
        <button
          v-for="z in ZOOM_CHOICES"
          :key="z"
          type="button"
          :aria-pressed="zoom === z"
          :title="z === 'auto' ? t('zoom.autoTitle', { n: autoPercent }) : `${z}%`"
          @click="setZoom(z)"
        >{{ z === 'auto' ? t('zoom.auto') : z }}</button>
      </div>
    </div>
  </div>

  <header class="mast">
    <Wordmark />
    <p class="tagline">{{ site.frase }}</p>
    <div class="navrow">
      <nav class="main" aria-label="Principal">
        <a
          v-for="item in nav"
          :key="item.key"
          :href="withBase(item.href)"
          :aria-current="current === item.key ? 'page' : undefined"
        >{{ item.label }}</a>
      </nav>
      <slot name="search" />
    </div>
  </header>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
  border-bottom: 1px solid var(--rule);
  padding-bottom: 8px;
}
.top-ctl {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 6px;
}
.ctl-sep {
  color: var(--rule);
}
.themes,
.zoom {
  display: flex;
  gap: 1px;
  align-items: baseline;
}
.themes button,
.zoom button {
  font: inherit;
  background: none;
  border: 0;
  color: var(--muted);
  cursor: pointer;
  padding: 2px 3px;
  text-decoration: none;
}
.themes button[aria-pressed='true'],
.zoom button[aria-pressed='true'] {
  color: var(--ink);
  font-weight: 700;
  cursor: default;
}
.themes button[aria-pressed='true'] {
  cursor: pointer;
}
.themes button[aria-pressed='true']::before,
.zoom button[aria-pressed='true']::before {
  content: '[';
}
.themes button[aria-pressed='true']::after,
.zoom button[aria-pressed='true']::after {
  content: ']';
}
/* no celular o tamanho é sempre 100% e o aparelho já tem zoom com os dedos: o controle some */
@media (max-width: 700px) {
  .zoom-only {
    display: none;
  }
}

.mast {
  padding-block: 28px 8px;
}
.tagline {
  font-family: var(--mono);
  font-size: 13px;
  color: var(--muted);
  margin: 10px 0 0;
}
.navrow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 24px;
  margin-top: 18px;
}
nav.main {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  font-family: var(--mono);
  font-size: 14px;
}
nav.main a,
nav.main a:visited {
  color: var(--ink);
}
nav.main a[aria-current='page'] {
  text-decoration: none;
  font-weight: 700;
}
nav.main a[aria-current='page']::before {
  content: '» ';
}
</style>
