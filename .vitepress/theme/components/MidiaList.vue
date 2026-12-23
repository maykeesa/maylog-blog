<script setup lang="ts">
import { useI18n } from '../composables/useI18n'
import { midiaResto, TIPOS, type Midia } from '../lib/midias'

/* As mídias citadas num bilhete: tipo, título (com link, se houver) e onde está o trecho. */
defineProps<{ midias: Midia[] }>()
const { t, lang } = useI18n()
</script>

<template>
  <ul class="midias" :aria-label="t('bil.midias')">
    <li v-for="(m, i) in midias" :key="i">
      <span class="tipo">{{ TIPOS[m.tipo][lang] }}</span>
      <span>
        <a v-if="m.link" :href="m.link" target="_blank" rel="noopener">{{ m.titulo }}</a>
        <template v-else>{{ m.titulo }}</template>{{ midiaResto(m, lang) }}
      </span>
    </li>
  </ul>
</template>

<style scoped>
.midias {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.5;
}
.midias li {
  display: grid;
  grid-template-columns: 72px 1fr;
  overflow-wrap: anywhere;
}
.tipo {
  color: var(--muted);
}
</style>
