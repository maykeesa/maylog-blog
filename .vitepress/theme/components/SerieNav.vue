<script setup lang="ts">
import { withBase } from 'vitepress'
import type { Post } from '../data/posts.data'
import { useI18n } from '../composables/useI18n'
import { useSerie } from '../composables/useSerie'

/* No fim do texto: a parte anterior e a próxima da série. */
const { post } = defineProps<{ post: Post }>()
const { t } = useI18n()
const { partes, indice, anterior, proxima } = useSerie(() => post)
</script>

<template>
  <nav v-if="partes.length > 1" class="serie-nav" :aria-label="t('serie.nav')">
    <a v-if="anterior" :href="withBase(anterior.url)" rel="prev">
      <small>← {{ t('serie.part', { n: indice }) }}</small>
      {{ anterior.titulo }}
    </a>
    <a v-if="proxima" class="prox" :href="withBase(proxima.url)" rel="next">
      <small>{{ t('serie.part', { n: indice + 2 }) }} →</small>
      {{ proxima.titulo }}
    </a>
  </nav>
</template>

<style scoped>
.serie-nav {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 40px 0 0;
}
.serie-nav a,
.serie-nav a:visited {
  display: grid;
  gap: 4px;
  align-content: start;
  border: 1px solid var(--rule);
  padding: 10px 12px;
  color: var(--link);
  font-weight: 600;
  font-size: 16px;
  line-height: 1.3;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.serie-nav a:hover {
  border-color: var(--ink);
  background: var(--bar);
}
.serie-nav .prox {
  grid-column: 2;
  text-align: right;
}
small {
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 400;
  color: var(--muted);
}
@media (max-width: 560px) {
  .serie-nav {
    grid-template-columns: 1fr;
  }
  .serie-nav .prox {
    grid-column: 1;
  }
}
</style>
