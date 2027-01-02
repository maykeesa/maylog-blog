<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { data as bilhetes, type Bilhete } from '../data/bilhetes.data'
import { dataHora } from '../lib/datas'
import { t } from '../lib/textos'
import BilheteCard from '../components/BilheteCard.vue'

/* A página de um bilhete só: é para ela que o link dele aponta. */
const { params } = useData()
const i = computed(() => bilhetes.findIndex((b) => b.id === params.value?.id))
const bilhete = computed<Bilhete | undefined>(() => bilhetes[i.value])
/* do mais novo para o mais antigo */
const antes = computed<Bilhete | undefined>(() => (bilhete.value ? bilhetes[i.value + 1] : undefined))
const depois = computed<Bilhete | undefined>(() => bilhetes[i.value - 1])
</script>

<template>
  <section class="um">
    <h1 class="bar"><span class="lbl">▸ {{ t('bil.one') }}</span></h1>
    <BilheteCard v-if="bilhete" :key="bilhete.id" :bilhete="bilhete" />
    <nav class="pager" aria-label="Bilhetes">
      <a v-if="antes" :href="withBase(`/bilhetes/${antes.id}`)">← {{ dataHora(antes) }}</a>
      <a :href="withBase('/bilhetes')">{{ t('bil.back') }}</a>
      <a v-if="depois" :href="withBase(`/bilhetes/${depois.id}`)">{{ dataHora(depois) }} →</a>
    </nav>
  </section>
</template>

<style scoped>
.um {
  margin-top: 40px;
}
.bar {
  margin-bottom: 14px;
}
.lbl {
  padding: 4px 8px;
}
</style>
