<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { Post } from '../data/posts.data'
import { data as site } from '../data/site.data'
import { useImpressao } from '../composables/useImpressao'
import { useTheme } from '../composables/useTheme'
import { arrumarQuebras } from '../data/plainText'
import { trechoSelecionado } from '../lib/selecao'
import Compartilhar from './Compartilhar.vue'
import StoryModal from './StoryModal.vue'

/* O compartilhar no fim de um post. */
const { post } = defineProps<{ post: Post }>()
const { theme } = useTheme()
const texto = () => document.querySelector('.post-body')
const { imprimir } = useImpressao(texto)

const url = computed(() => site.url.replace(/\/$/, '') + post.url)
const story = shallowRef<{ quote: string; fromSelection: boolean } | null>(null)

/* se o leitor selecionou um trecho do post antes de clicar, ele vira a citação */
function openStory() {
  const trecho = trechoSelecionado(texto())
  /* innerText: as quebras como aparecem na página, não as do HTML */
  const bq = arrumarQuebras(texto()?.querySelector('blockquote')?.innerText ?? '')
  story.value = { quote: trecho || bq || post.subtitulo || post.resumo, fromSelection: !!trecho }
}
</script>

<template>
  <Compartilhar class="no-post" :url="url" :titulo="post.titulo" @story="openStory" @imprimir="imprimir" />
  <StoryModal
    v-if="story"
    :post="post"
    :url="url"
    :quote="story.quote"
    :from-selection="story.fromSelection"
    :theme="theme"
    @close="story = null"
  />
</template>

<style scoped>
.no-post {
  margin-top: 36px;
  padding: 10px 0;
  border-top: 1px solid var(--rule);
  border-bottom: 1px solid var(--rule);
}
</style>
