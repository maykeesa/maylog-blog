<script setup lang="ts">
import { withBase } from 'vitepress'
import { data as bilhetes } from '../data/bilhetes.data'
import { t } from '../lib/textos'
import Section from '../components/Section.vue'
import BilheteCard from '../components/BilheteCard.vue'

</script>

<template>
  <Section id="bilhetes" :label="t('nav.bilhetes')">
    <template #side><a :href="withBase('/bilhetes.xml')" target="_blank" rel="noopener">rss</a></template>
    <p v-if="!bilhetes.length" class="aviso">{{ t('bil.none') }}</p>
    <div class="pilha">
      <BilheteCard v-for="b in bilhetes" :id="b.id" :key="b.id" :bilhete="b" />
    </div>
  </Section>
</template>

<style scoped>
.pilha {
  display: grid;
  gap: 18px;
}
</style>
