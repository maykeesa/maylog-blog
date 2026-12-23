<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import type { Statsfm } from '../site'
import { useI18n } from '../composables/useI18n'
import { topArtist } from '../lib/topArtist'

/*
  Artista mais ouvido no período, com link para o perfil no stats.fm (api/ouvindo.ts).
  Até a resposta chegar, ou se ela falhar, mostra o texto do conteudo/site.yml.
  No npm run dev as funções de api/ não rodam, então aparece sempre o texto.
*/
const { statsfm, fallback } = defineProps<{ statsfm: Statsfm; fallback: string }>()
const { t } = useI18n()
const artist = shallowRef<string>()

onMounted(async () => {
  artist.value = await topArtist(statsfm)
})
</script>

<template>
  <a
    v-if="artist"
    :href="`https://stats.fm/user/${statsfm.usuario}`"
    :title="t(`statsfm.${statsfm.periodo}`)"
    target="_blank"
    rel="noopener"
    >{{ artist }}</a
  >
  <template v-else>{{ fallback }}</template>
</template>
