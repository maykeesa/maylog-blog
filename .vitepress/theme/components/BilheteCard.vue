<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { Bilhete } from '../data/bilhetes.data'
import { data as site } from '../data/site.data'
import { useI18n } from '../composables/useI18n'
import { useFlash } from '../composables/useFlash'
import { useTheme } from '../composables/useTheme'
import { midiaResto } from '../lib/midias'
import BilheteInfo from './BilheteInfo.vue'
import MidiaList from './MidiaList.vue'
import StoryModal from './StoryModal.vue'

/* Um bilhete: o papelzinho com o texto, a data (que é o link dele) e o compartilhar. Na prévia do painel, sem o compartilhar. */
const { bilhete } = defineProps<{ bilhete: Bilhete; previa?: boolean }>()
const { t, lang, href } = useI18n()
const { theme } = useTheme()
const { message: copied, flash } = useFlash()

const url = computed(() => `${site.url.replace(/\/$/, '')}${href('/bilhetes')}#${bilhete.id}`)
const story = shallowRef(false)

/* assinatura da imagem: a primeira mídia ou, sem mídia, o autor que fecha a citação */
const assinatura = computed(() => {
  const m = bilhete.midias[0]
  if (!m) return bilhete.autor ?? ''
  return m.titulo + midiaResto({ ...m, autor: m.autor ?? bilhete.autor }, lang.value)
})

/* o que a imagem para stories precisa saber; sem foto no bilhete, ela usa uma das cenas pontilhadas */
const subject = computed(() => ({
  slug: '',
  n: bilhete.id.replace(/-/g, ''),
  dataLog: `${bilhete.data.replace(/-/g, '.')} ${bilhete.hora}`,
  titulo: assinatura.value,
  subtitulo: '',
  tema: '',
  tags: [],
  foto: bilhete.foto
}))

async function copy() {
  try {
    await navigator.clipboard.writeText(url.value)
    flash(t('share.copied'))
  } catch {
    flash(`${t('share.fail')} ${url.value}`)
  }
}
</script>

<template>
  <article class="bilhete">
    <!-- o HTML sai do Markdown dos arquivos em conteudo/bilhetes/, montado no build -->
    <div class="txt" lang="pt-BR" v-html="bilhete.html"></div>
    <MidiaList v-if="bilhete.midias.length" class="origem" :midias="bilhete.midias" />
    <footer>
      <BilheteInfo :bilhete="bilhete" />
      <span v-if="!previa" class="acts">
        <button type="button" class="linkbtn" @click="copy">{{ copied || t('share.copy') }}</button>
        <button type="button" class="linkbtn" @click="story = true">{{ t('bil.image') }}</button>
      </span>
    </footer>
    <StoryModal v-if="story" bilhete :post="subject" :url="url" :quote="bilhete.texto" :from-selection="true" :theme="theme" @close="story = false" />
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
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  font-family: var(--mono);
  font-size: 12px;
}
.acts {
  display: flex;
  gap: 14px;
}
</style>
