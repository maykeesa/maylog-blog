<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import type { Bilhete } from '../data/bilhetes.data'
import { t } from '../lib/textos'

/* Data e hora do bilhete (que são o link dele) e quantos caracteres o texto tem. */
const { bilhete } = defineProps<{ bilhete: Bilhete }>()

const date = computed(() => bilhete.data.split('-').reverse().join('.'))
const letras = computed(() => t('bil.chars', { n: bilhete.letras.toLocaleString('pt-BR') }))
</script>

<template>
  <span class="info">
    <a :href="withBase(`${'/bilhetes'}#${bilhete.id}`)"><time :datetime="`${bilhete.data}T${bilhete.hora}`">{{ date }} · {{ bilhete.hora }}</time></a>
    <span v-if="bilhete.letras"> · {{ letras }}</span>
  </span>
</template>

<style scoped>
.info,
.info a,
.info a:visited {
  color: var(--muted);
}
</style>
