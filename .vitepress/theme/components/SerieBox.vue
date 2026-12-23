<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import type { Post } from '../data/posts.data'
import { useI18n } from '../composables/useI18n'
import { useSerie } from '../composables/useSerie'
import Section from './Section.vue'

/* No começo do post: o nome da série e a lista das partes. Com uma parte só, fica apenas a barra.
   Se o post também tem sumário, a lista começa fechada, para o texto não ficar lá embaixo. */
const { post } = defineProps<{ post: Post }>()
const { t } = useI18n()
const { partes, indice } = useSerie(() => post)

const nome = computed(() => `${t('serie.name')} ${post.serie}`)
</script>

<template>
  <Section v-if="partes.length > 1" id="serie" class="serie" :fechada="post.sumario" :label="nome" :side="t('serie.partOf', { n: indice + 1, total: partes.length })">
    <ol>
      <li v-for="p in partes" :key="p.slug">
        <span v-if="p.slug === post.slug" class="atual" aria-current="page">{{ p.titulo }} <small>← {{ t('serie.here') }}</small></span>
        <a v-else :href="withBase(p.url)">{{ p.titulo }}</a>
      </li>
    </ol>
  </Section>
  <p v-else class="bar serie so">
    <span>{{ nome }}</span>
    <span class="side">{{ t('serie.part', { n: 1 }) }}</span>
  </p>
</template>

<style scoped>
.serie {
  margin: 24px 0 28px;
}
.so {
  padding: 4px 0 4px 8px;
}
ol {
  margin: 0;
  padding: 0 0 0 34px;
  display: grid;
  gap: 6px;
  font-size: 16px;
  line-height: 1.45;
}
li::marker {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
}
.atual {
  font-weight: 600;
}
small {
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 400;
  color: var(--muted);
  white-space: nowrap;
}
</style>
