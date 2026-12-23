<script setup lang="ts">
import { withBase } from 'vitepress'
import { data as bilhetes } from '../data/bilhetes.data'
import { useI18n } from '../composables/useI18n'
import Section from '../components/Section.vue'
import BilheteCard from '../components/BilheteCard.vue'

const { t, lang } = useI18n()
</script>

<template>
  <Section id="bilhetes" :label="t('nav.bilhetes')">
    <template #side><a :href="withBase('/bilhetes.xml')" target="_blank" rel="noopener">rss</a></template>
    <p v-if="lang === 'en'" class="aviso">{{ t('bil.ptOnly') }}</p>
    <p v-if="!bilhetes.length" class="aviso">{{ t('bil.none') }}</p>
    <div class="pilha">
      <BilheteCard v-for="b in bilhetes" :id="b.id" :key="b.id" :bilhete="b" />
    </div>
  </Section>
</template>

<style scoped>
.aviso {
  font-family: var(--mono);
  font-size: 13px;
  color: var(--muted);
  margin: 0 0 16px;
}
.pilha {
  display: grid;
  gap: 18px;
}
</style>
