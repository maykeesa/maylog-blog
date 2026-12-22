<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { data as site } from '../data/site.data'
import { useI18n } from '../composables/useI18n'
import { useTheme } from '../composables/useTheme'
import Section from './Section.vue'

/*
  Comentários do post pelo Giscus: ficam nas Discussions do repositório no GitHub, uma conversa por post.
  A conversa é achada pelo nome da pasta (slug), então português e inglês mostram a mesma.
  O Giscus só é baixado quando o leitor chega perto daqui.
  Quem usa passa :key com o post e o idioma: trocar de um ou de outro monta tudo de novo.
*/
const { slug } = defineProps<{ slug: string }>()

const GISCUS = 'https://giscus.app'
const { t, lang } = useI18n()
const { theme } = useTheme()
const box = useTemplateRef<HTMLElement>('box')
const state = shallowRef<'waiting' | 'ready' | 'failed'>('waiting')
const discussions = `https://github.com/${site.comentarios.repo}/discussions`

/* as cores ficam em public/giscus/. O Giscus busca o arquivo pela internet, então no localhost vale um tema pronto dele */
function themeUrl() {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) return theme.value === 'dark' ? 'dark' : 'light'
  return `${location.origin}/giscus/${theme.value}.css`
}

let applied = ''
let observer: IntersectionObserver | undefined

const frame = () => box.value?.querySelector('iframe')?.contentWindow

function load() {
  observer?.disconnect()
  applied = themeUrl()
  const c = site.comentarios
  const s = document.createElement('script')
  Object.assign(s.dataset, {
    repo: c.repo,
    repoId: c.repoId,
    category: c.categoria,
    categoryId: c.categoriaId,
    mapping: 'specific',
    term: slug,
    strict: '1',
    reactionsEnabled: '1',
    emitMetadata: '0',
    inputPosition: 'top',
    theme: applied,
    lang: lang.value
  })
  s.src = `${GISCUS}/client.js`
  s.async = true
  s.crossOrigin = 'anonymous'
  s.onerror = () => (state.value = 'failed')
  box.value?.after(s)
}

function sendTheme() {
  const next = themeUrl()
  if (next === applied) return
  applied = next
  frame()?.postMessage({ giscus: { setConfig: { theme: next } } }, GISCUS)
}

/* a primeira mensagem do Giscus avisa que ele abriu; se o tema mudou enquanto carregava, manda o novo */
function onMessage(e: MessageEvent) {
  if (e.origin !== GISCUS || e.source !== frame()) return
  state.value = 'ready'
  sendTheme()
}

watch(theme, () => {
  if (state.value === 'ready') sendTheme()
})

onMounted(() => {
  window.addEventListener('message', onMessage)
  /* volta do login no GitHub (?giscus=…): carrega logo, porque é o Giscus que guarda a sessão e limpa o endereço */
  if (new URLSearchParams(location.search).has('giscus')) {
    load()
    return
  }
  observer = new IntersectionObserver(
    (seen) => {
      if (seen.some((x) => x.isIntersecting)) load()
    },
    { rootMargin: '500px' }
  )
  if (box.value) observer.observe(box.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('message', onMessage)
})
</script>

<template>
  <Section id="comentarios" :label="t('com.title')" :side="t('com.side')" class="comments">
    <p v-if="state !== 'ready'" class="note">
      {{ t(state === 'failed' ? 'com.failed' : 'com.loading') }}
      <a :href="discussions" target="_blank" rel="noopener">{{ t('com.open') }}</a>
    </p>
    <div>
      <div id="comentarios" ref="box" class="giscus"></div>
    </div>
  </Section>
</template>

<style scoped>
.comments {
  margin-top: 48px;
}
.note {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
  margin: 0 0 10px;
}
/* com outro color-scheme, o navegador pinta um fundo branco atrás do iframe no tema escuro */
.giscus {
  min-height: 1px;
}
.giscus :deep(iframe) {
  width: 100%;
  border: 0;
  color-scheme: light;
}
</style>
