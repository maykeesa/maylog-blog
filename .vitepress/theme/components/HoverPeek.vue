<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vitepress'
import { useI18n } from '../composables/useI18n'
import PostArt from './PostArt.vue'
import { currentZoom } from '../composables/useZoom'

/*
  Janelinha de prévia que segue o mouse sobre qualquer link de post com data-n
  (listas da home, arquivos, 404). Só em telas com mouse.
*/
const n = shallowRef<string | null>(null)
const pos = shallowRef({ left: 0, top: 0 })
const box = useTemplateRef<HTMLElement>('box')
const { t, posts } = useI18n()
const route = useRoute()

const post = computed(() => posts.value.find((p) => p.n === n.value))
/* nome do arquivo na barra: "012.md", ou "012.en.md" na versão traduzida */
const fileName = computed(() => {
  const p = post.value
  if (!p) return ''
  return `${p.n}${p.url.startsWith('/en/') && !p.ptOnly ? '.en' : ''}.md`
})
const boxStyle = computed(() => ({ left: `${pos.value.left}px`, top: `${pos.value.top}px` }))

let enabled = false

async function place(x: number, y: number) {
  await nextTick()
  const el = box.value
  if (!el) return
  /* com o tamanho da página aumentado, a janelinha também cresce: as contas são feitas na tela e convertidas */
  const z = currentZoom()
  const pw = el.offsetWidth * z, ph = el.offsetHeight * z
  let left = x + 18
  if (left + pw > window.innerWidth - 12) left = Math.max(12, x - pw - 18)
  /* perto da borda de baixo ela encosta e para, ao lado do mouse, em vez de pular para cima dele */
  const top = Math.max(12, Math.min(y + 18, window.innerHeight - 12 - ph))
  pos.value = { left: left / z, top: top / z }
}

function linkFrom(e: Event) {
  return (e.target as HTMLElement | null)?.closest?.('a[data-n]') as HTMLAnchorElement | null
}
function onOver(e: MouseEvent) {
  const a = linkFrom(e)
  if (!a) return
  n.value = a.dataset.n || null
  place(e.clientX, e.clientY)
}
function onMove(e: MouseEvent) {
  if (n.value) place(e.clientX, e.clientY)
}
function onOut(e: MouseEvent) {
  const a = linkFrom(e)
  if (a && !a.contains(e.relatedTarget as Node)) n.value = null
}
function hide() {
  n.value = null
}

onMounted(() => {
  enabled = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  if (!enabled) return
  document.addEventListener('mouseover', onOver)
  document.addEventListener('mousemove', onMove, { passive: true })
  document.addEventListener('mouseout', onOut)
  document.addEventListener('click', hide)
})
onBeforeUnmount(() => {
  document.removeEventListener('mouseover', onOver)
  document.removeEventListener('mousemove', onMove)
  document.removeEventListener('mouseout', onOut)
  document.removeEventListener('click', hide)
})
watch(() => route.path, hide)
</script>

<template>
  <Teleport to="body">
    <div v-if="post" ref="box" class="peek" aria-hidden="true" :style="boxStyle">
      <div class="peek-bar"><span>{{ t('peek.entry') }} {{ fileName }}</span><span>_□×</span></div>
      <div class="peek-body">
        <PostArt :post="post" :scene-ratio="280 / 80" />
        <p class="peek-t">{{ post.titulo }}</p>
        <p class="peek-ex">{{ post.resumo }}</p>
        <p class="peek-m">
          {{ post.minutos }} min · {{ post.tema }}<template v-if="post.ptOnly"> · {{ t('log.ptOnly') }}</template> · {{ t('peek.read') }}
        </p>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.peek {
  position: fixed;
  z-index: 20;
  width: 300px;
  max-width: calc(100vw - 32px);
  background: var(--bg);
  color: var(--ink);
  border: 1px solid var(--ink);
  box-shadow: 4px 4px 0 var(--ink);
  pointer-events: none;
}
.peek-bar {
  background: var(--bar);
  border-bottom: 1px solid var(--ink);
  font-family: var(--mono);
  font-size: 11px;
  display: flex;
  justify-content: space-between;
  padding: 3px 8px;
}
.peek-bar span:last-child {
  letter-spacing: 0.15em;
}
.peek-body {
  padding: 10px;
  display: grid;
  gap: 8px;
}
.peek-t {
  font-weight: 600;
  font-size: 17px;
  line-height: 1.25;
  margin: 0;
}
.peek-ex {
  font-size: 14px;
  line-height: 1.5;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.peek-m {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--muted);
  margin: 0;
}
</style>
