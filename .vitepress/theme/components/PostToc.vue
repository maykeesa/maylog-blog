<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vitepress'
import Section from './Section.vue'
import { useI18n } from '../composables/useI18n'
import { highlightTarget, smoothScrollTo } from '../composables/useSmoothScroll'
import { MIN_SECOES } from '../lib/sumario'
import { currentZoom } from '../composables/useZoom'

/*
  Sumário do post, montado a partir dos subtítulos (##) já renderizados.
  Aparece no topo (com 3 ou mais partes) e numa barra fixa que surge ao rolar,
  com a parte atual, o sumário recolhível e uma linha de progresso de leitura.
*/
const { title } = defineProps<{ title: string }>()

interface Head {
  id: string
  text: string
}
const heads = shallowRef<Head[]>([])
const current = shallowRef(-1)
const showBar = shallowRef(false)
const popOpen = shallowRef(false)
const progress = shallowRef(0)
const wrap = useTemplateRef<HTMLElement>('wrap')
const route = useRoute()
const { t } = useI18n()

const pad = (n: number) => String(n).padStart(2, '0')
const hasToc = computed(() => heads.value.length >= MIN_SECOES)
const partsLabel = computed(() => `${heads.value.length} ${t('toc.parts')}`)
/* "§ 02 · o arquivo em branco" e "02/08" na barra fixa */
const currentLabel = computed(() => `§ ${pad(current.value + 1)} · ${heads.value[current.value]?.text ?? t('toc.intro')}`)
const position = computed(() => `${pad(current.value + 1)}/${pad(heads.value.length)}`)
const progressStyle = computed(() => ({ width: `${progress.value * 100}%` }))

/* distância da barra fixa: o subtítulo para logo abaixo dela, sem ficar escondido */
const BAR_OFFSET = -84

/* desliza até a parte do sumário e atualiza o endereço (#parte) sem pular */
function goTo(id: string) {
  popOpen.value = false
  const el = document.getElementById(id)
  if (!el) return
  smoothScrollTo(el, BAR_OFFSET, () => highlightTarget(el))
  history.replaceState(history.state, '', `#${id}`)
}

/* o título da barra fixa leva de volta ao topo */
function toTop() {
  popOpen.value = false
  smoothScrollTo(0)
}

let headEls: HTMLElement[] = []

function collect() {
  /* subtítulos ## do texto (o VitePress envolve o conteúdo em divs; os de dentro de caixas e citações ficam de fora) */
  headEls = Array.from(document.querySelectorAll<HTMLElement>('.post-body h2')).filter(
    (h) => !h.closest('.custom-block, blockquote')
  )
  heads.value = headEls.map((h) => ({
    id: h.id,
    /* o VitePress põe uma âncora invisível no fim do subtítulo; fica só o texto */
    text: (h.textContent || '').replace(/[​‌‍﻿]/g, '').replace(/\s*#\s*$/, '').trim()
  }))
  update()
}

function update() {
  const h1 = document.querySelector('.post h1')
  showBar.value = !!h1 && h1.getBoundingClientRect().bottom < 0
  if (!showBar.value) popOpen.value = false
  let idx = -1
  headEls.forEach((h, i) => {
    if (h.getBoundingClientRect().top < 100 * currentZoom()) idx = i
  })
  current.value = idx
  const art = document.querySelector('.post')?.getBoundingClientRect()
  if (art) {
    const total = art.height - window.innerHeight
    progress.value = total > 0 ? Math.min(1, Math.max(0, -art.top / total)) : 1
  }
}


function onDoc(e: MouseEvent) {
  if (popOpen.value && wrap.value && !wrap.value.contains(e.target as Node)) popOpen.value = false
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') popOpen.value = false
}

/* o texto do post pode chegar depois (navegação entre posts sem recarregar): refaz o sumário quando ele muda */
let observer: MutationObserver | undefined
let pending = 0
onMounted(() => {
  collect()
  const body = document.querySelector('.post-body')
  if (body) {
    observer = new MutationObserver(() => {
      cancelAnimationFrame(pending)
      pending = requestAnimationFrame(collect)
    })
    observer.observe(body, { childList: true, subtree: true })
  }
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update)
  document.addEventListener('click', onDoc)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(pending)
  window.removeEventListener('scroll', update)
  window.removeEventListener('resize', update)
  document.removeEventListener('click', onDoc)
  document.removeEventListener('keydown', onKey)
})
watch(
  () => route.path,
  () => nextTick(collect)
)
</script>

<template>
  <Section v-if="hasToc" id="sumario" :label="t('toc.title')" :side="partsLabel" class="toc">
    <ol class="toc-list">
      <li v-for="h in heads" :key="h.id">
        <a :href="`#${h.id}`" @click.prevent="goTo(h.id)"><span class="tt">{{ h.text }}</span><i></i>↓</a>
      </li>
    </ol>
  </Section>

  <div v-show="showBar" class="postbar">
    <div class="postbar-in">
      <div class="pb-text">
        <button type="button" class="pb-title" :title="t('toc.top')" @click="toTop">{{ title }}</button>
        <span class="pb-sec">{{ currentLabel }}</span>
      </div>
      <div v-if="hasToc" ref="wrap" class="pb-toc">
        <button type="button" class="ddbtn" :aria-expanded="popOpen" @click.stop="popOpen = !popOpen">
          <span class="k">{{ t('toc.contents') }}</span><b>{{ position }}</b><span class="k">▾</span>
        </button>
        <div v-if="popOpen" class="pop">
          <div class="pop-bar"><span>{{ t('toc.title') }}</span><span>{{ partsLabel }}</span></div>
          <ol class="toc-list">
            <li v-for="(h, i) in heads" :key="h.id" :class="{ active: i === current }">
              <a :href="`#${h.id}`" @click.prevent="goTo(h.id)"><span class="tt">{{ h.text }}</span><i></i>↓</a>
            </li>
          </ol>
        </div>
      </div>
    </div>
    <div class="pb-progress" aria-hidden="true"><span :style="progressStyle"></span></div>
  </div>
</template>

<style scoped>
.toc {
  margin: 0 0 32px;
}
.toc :deep(.sec-body) {
  padding-top: 6px;
}
.toc-list {
  list-style: none;
  margin: 0;
  padding: 0;
  counter-reset: toc;
  font-family: var(--mono);
  font-size: 13px;
}
.toc-list li {
  counter-increment: toc;
  display: flex;
  gap: 10px;
  align-items: baseline;
  border-bottom: 1px dotted var(--rule);
}
.toc-list li::before {
  content: counter(toc, decimal-leading-zero);
  color: var(--muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  padding-left: 2px;
}
.toc-list a {
  flex: 1;
  display: flex;
  gap: 8px;
  padding: 5px 2px 5px 0;
  text-decoration: none;
}
.toc-list a:hover .tt {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.toc-list a i {
  flex: 1;
  border-bottom: 1px dotted currentColor;
  opacity: 0.35;
  transform: translateY(-4px);
  min-width: 12px;
}
.toc-list li.active a {
  color: var(--ink);
  font-weight: 700;
}
.toc-list li.active .tt::before {
  content: '» ';
}

.postbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 18;
  background: var(--bg);
  border-bottom: 1px solid var(--rule);
  padding-top: env(safe-area-inset-top, 0px);
}
.postbar-in {
  max-width: 680px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 16px;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  padding-block: 8px;
}
.pb-text {
  display: grid;
  min-width: 0;
  flex: 1;
}
.pb-title {
  font: inherit;
  font-weight: 600;
  font-size: 15px;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--ink);
  background: none;
  border: 0;
  padding: 0;
  text-align: left;
  cursor: pointer;
}
.pb-title:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.pb-sec {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pb-toc {
  position: relative;
  flex: none;
  font-family: var(--mono);
  font-size: 12px;
}
.ddbtn {
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--rule);
  padding: 3px 8px;
  cursor: pointer;
  display: flex;
  gap: 6px;
  align-items: baseline;
}
.ddbtn b {
  font-weight: 500;
}
.ddbtn .k {
  color: var(--muted);
}
.ddbtn:hover,
.ddbtn[aria-expanded='true'] {
  border-color: var(--ink);
  background: var(--bar);
}
.pop {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 290px;
  max-width: calc(100vw - 32px);
  background: var(--bg);
  border: 1px solid var(--ink);
  box-shadow: 4px 4px 0 var(--ink);
}
.pop-bar {
  background: var(--bar);
  border-bottom: 1px solid var(--ink);
  display: flex;
  justify-content: space-between;
  padding: 3px 8px;
  font-size: 11px;
}
.pop-bar span:last-child {
  color: var(--muted);
}
.pop .toc-list {
  padding: 4px 8px 6px;
}
.pb-progress {
  height: 2px;
}
.pb-progress span {
  display: block;
  height: 100%;
  background: var(--ink);
}
</style>
