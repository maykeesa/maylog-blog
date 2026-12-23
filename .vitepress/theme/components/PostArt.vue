<script setup lang="ts">
import { computed } from 'vue'
import type { Post } from '../data/posts.data'
import { data as site } from '../data/site.data'
import { sceneFor } from '../lib/sceneFor'
import { previewOf } from '../lib/banners'
import BannerArt from './BannerArt.vue'
import SceneArt from './SceneArt.vue'

/*
  Imagem de um post: o banner, ou a primeira imagem do texto, ou a cena fixa do post.
  O estilo (pontilhado ou foto) vem de "previa.imagem", no conteudo/site.yml.
  "sceneRatio" é o formato da cena; as imagens do post são sempre 340×190.
*/
const { post, sceneRatio = 340 / 190 } = defineProps<{ post: Post; sceneRatio?: number }>()
const art = computed(() => previewOf(post))
</script>

<template>
  <img v-if="site.previa.imagem !== 'pontilhado' && art?.foto" class="foto" :class="{ pb: site.previa.imagem === 'foto-pb' }" :src="art.foto" alt="" />
  <BannerArt v-else-if="art?.dither" :src="art.dither" />
  <SceneArt v-else :scene="sceneFor(post)" :ratio="sceneRatio" />
</template>

<style scoped>
.foto {
  display: block;
  width: 100%;
  aspect-ratio: 340 / 190;
  object-fit: cover;
}
.pb {
  filter: grayscale(1);
}
</style>
