<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import type { Bilhete } from '../data/bilhetes.data'
import { useI18n } from '../composables/useI18n'

/* Data e hora do bilhete (que são o link dele) e quantos caracteres o texto tem. */
const { bilhete } = defineProps<{ bilhete: Bilhete }>()
const { t, lang, href } = useI18n()

const date = computed(() => (lang.value === 'en' ? bilhete.data.replace(/-/g, '.') : bilhete.data.split('-').reverse().join('.')))
const letras = computed(() => t('bil.chars', { n: bilhete.letras.toLocaleString(lang.value === 'en' ? 'en' : 'pt-BR') }))
</script>

<template>
  <span class="info">
    <a :href="withBase(`${href('/bilhetes')}#${bilhete.id}`)"><time :datetime="`${bilhete.data}T${bilhete.hora}`">{{ date }} · {{ bilhete.hora }}</time></a>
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
