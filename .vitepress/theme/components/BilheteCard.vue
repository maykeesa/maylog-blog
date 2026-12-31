<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import type { Bilhete } from '../data/bilhetes.data'
import { data as site } from '../data/site.data'
import { trechoSelecionado } from '../lib/selecao'
import { t } from '../lib/textos'
import { useImpressao } from '../composables/useImpressao'
import { useTheme } from '../composables/useTheme'
import { midiaResto } from '../lib/midias'
import BilheteInfo from './BilheteInfo.vue'
import Compartilhar from './Compartilhar.vue'
import MidiaList from './MidiaList.vue'
import StoryModal from './StoryModal.vue'
import Wordmark from './Wordmark.vue'

/* Um bilhete: o papelzinho com o texto, a data (que é o link dele) e o compartilhar. Na prévia do painel, sem o compartilhar. */
const { bilhete } = defineProps<{ bilhete: Bilhete; previa?: boolean }>()
const { theme } = useTheme()

const url = computed(() => `${site.url.replace(/\/$/, '')}${'/bilhetes'}#${bilhete.id}`)
const texto = useTemplateRef<HTMLElement>('texto')
const story = shallowRef<{ quote: string; fromSelection: boolean; assinada: boolean }>()

/* com um trecho selecionado, a imagem é só dele; sem seleção, é o bilhete inteiro */
function openStory() {
  const trecho = trechoSelecionado(texto.value)
  /* num bilhete que mistura citação e texto próprio, só o trecho da citação leva o nome da obra */
  const citacoes = [...(texto.value?.querySelectorAll('blockquote') ?? [])]
  const assinada = !trecho || !citacoes.length || citacoes.some((c) => trechoSelecionado(c))
  story.value = { quote: trecho ?? bilhete.texto, fromSelection: !!trecho, assinada }
}

/* assinatura da imagem: a primeira mídia ou, sem mídia, o autor que fecha a citação */
const assinatura = computed(() => {
  const m = bilhete.midias[0]
  if (!m) return bilhete.autor ?? ''
  return m.titulo + midiaResto({ ...m, autor: m.autor ?? bilhete.autor })
})

/* o que a imagem para stories precisa saber; sem foto no bilhete, ela usa uma das cenas pontilhadas */
const subject = computed(() => ({
  slug: '',
  n: bilhete.id.replace(/-/g, ''),
  dataLog: `${bilhete.data.replace(/-/g, '.')} ${bilhete.hora}`,
  titulo: story.value?.assinada === false ? '' : assinatura.value,
  subtitulo: '',
  tema: '',
  tags: [],
  foto: bilhete.foto
}))

/* só este bilhete vai para o papel (styles/print.css) */
const imprimindo = shallowRef(false)
const { imprimir } = useImpressao(() => texto.value)
async function imprimirEste() {
  imprimindo.value = true
  window.addEventListener('afterprint', () => (imprimindo.value = false), { once: true })
  await nextTick()
  await imprimir()
}
const tituloDoLink = computed(() => `${t('bil.one')} · ${site.nome}`)
</script>

<template>
  <article class="bilhete" :class="{ 'a-imprimir': imprimindo }">
    <Wordmark v-if="imprimindo" class="so-papel" />
    <!-- o HTML sai do Markdown dos arquivos em conteudo/bilhetes/, montado no build -->
    <div ref="texto" class="txt" lang="pt-BR" v-html="bilhete.html"></div>
    <MidiaList v-if="bilhete.midias.length" class="origem" :midias="bilhete.midias" />
    <footer>
      <BilheteInfo :bilhete="bilhete" />
      <Compartilhar v-if="!previa" class="acts" :url="url" :titulo="tituloDoLink" @story="openStory" @imprimir="imprimirEste" />
    </footer>
    <p v-if="imprimindo" class="so-papel endereco">{{ url.replace(/^https?:\/\//, '') }}</p>
    <StoryModal
      v-if="story"
      bilhete
      :post="subject"
      :url="url"
      :quote="story.quote"
      :from-selection="story.fromSelection"
      :theme="theme"
      @close="story = undefined"
    />
  </article>
</template>

<style scoped>
.bilhete {
  background: var(--bar);
  padding: 18px 20px 12px;
  scroll-margin-top: 24px;
}
.bilhete:target {
  outline: 2px solid var(--link);
  outline-offset: 3px;
}
.txt {
  font-size: 19px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.txt :deep(p) {
  margin: 0 0 12px;
}
.txt :deep(blockquote) {
  margin: 0 0 16px;
  padding: 0 0 0 18px;
  /* a mesma barra das citações dos posts */
  border-left: 3px double var(--ink);
  font-style: italic;
}
.txt :deep(blockquote p:last-child) {
  margin: 0;
}
.txt :deep(figure) {
  margin: 0 0 14px;
}
.txt :deep(figure a) {
  display: block;
}
.txt :deep(figure img) {
  display: block;
  margin: 0 auto;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 560px;
}
.txt :deep(figcaption) {
  font-size: 15px;
  line-height: 1.45;
  color: var(--muted);
  text-align: center;
  margin-top: 8px;
}
/* várias imagens seguidas: em quadrados, e cada uma abre inteira ao clicar */
.txt :deep(.galeria) {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin: 0 0 14px;
}
.txt :deep(.galeria figure) {
  margin: 0;
}
.txt :deep(.galeria figure:last-child:nth-child(odd)) {
  grid-column: 1 / -1;
}
.txt :deep(.galeria img) {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
}
.txt :deep(.galeria figure:last-child:nth-child(odd) img) {
  aspect-ratio: 2;
}
.origem {
  margin: 0 0 14px;
  padding-top: 10px;
  border-top: 1px dotted var(--muted);
}
.bilhete footer {
  display: grid;
  gap: 8px;
  font-family: var(--mono);
  font-size: 12px;
}
.bilhete .acts {
  font-size: 12px;
}
</style>
