<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { withBase } from 'vitepress'
import { data as site } from '../data/site.data'
import { data as bilhetes, type Bilhete } from '../data/bilhetes.data'
import { t, entries } from '../lib/textos'
import { data as posts } from '../data/posts.data'
import Section from '../components/Section.vue'
import LogList from '../components/LogList.vue'
import SceneArt from '../components/SceneArt.vue'
import BilheteResumo from '../components/BilheteResumo.vue'
import AoAcaso from '../components/AoAcaso.vue'
import TopArtist from '../components/TopArtist.vue'

const RECENTES = 6
const recentes = computed(() => posts.slice(0, RECENTES))
const primeiro = computed(() => posts[posts.length - 1]?.n ?? '001')
const ultimo = computed(() => posts[0]?.n ?? '001')
const agoraData = site.agora.atualizado.slice(8, 10) + '.' + site.agora.atualizado.slice(5, 7)

/* o último bilhete fica na home por 30 dias; depois, só na página deles */
const VALIDADE = 30 * 24 * 60 * 60 * 1000
const bilhete = shallowRef<Bilhete | undefined>(bilhetes[0])
onMounted(() => {
  if (bilhete.value && Date.now() - new Date(bilhete.value.data).getTime() > VALIDADE) bilhete.value = undefined
})
</script>

<template>
  <Section id="leiame" :label="t('home.readme')" :side="t('home.file')">
    <div class="intro">
      <SceneArt :ratio="340 / 96" caption />
      <p>{{ t('home.intro') }}</p>
    </div>
  </Section>

  <Section v-if="bilhete" id="bilhete" :label="t('bil.last')">
    <template #side><a :href="withBase('/bilhetes')">{{ t('bil.all') }}</a></template>
    <BilheteResumo :bilhete="bilhete" />
  </Section>

  <Section id="recentes" :label="t('home.recent')" :side="entries(posts.length)">
    <p v-if="!posts.length" class="more empty">{{ t('log.none') }}</p>
    <LogList v-if="posts.length" :posts="recentes" head />
    <p v-if="posts.length" class="more">
      <a :href="withBase('/arquivos')">{{ t('home.all') }} ({{ ultimo }} → {{ primeiro }})</a>
      <AoAcaso />
    </p>
  </Section>

  <div class="cols">
    <Section v-if="site.agora.itens.length" id="agora" :label="t('home.now')" :side="agoraData">
      <dl class="kv">
        <template v-for="item in site.agora.itens" :key="item.rotulo">
          <dt>{{ item.rotulo }}</dt>
          <dd>
            <TopArtist v-if="item.statsfm" :statsfm="item.statsfm" :fallback="item.valor" />
            <template v-else>{{ item.valor }}</template>
          </dd>
        </template>
      </dl>
    </Section>
    <Section v-if="site.acompanho.length" id="acompanho" :label="t('home.following')" :side="t('home.elsewhere')">
      <ul class="follow">
        <li v-for="c in site.acompanho" :key="c.url">
          <a :href="c.url" target="_blank" rel="noopener">{{ c.nome }}</a> <span class="via">{{ c.onde }}</span>
        </li>
      </ul>
    </Section>
  </div>
</template>

<style scoped>
.intro {
  display: grid;
  gap: 16px;
}
.intro p {
  margin: 0;
}
.more {
  font-family: var(--mono);
  font-size: 13px;
  margin: 12px 0 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
}
.empty {
  color: var(--muted);
}
.cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 32px;
  align-items: start;
}
@media (max-width: 560px) {
  .cols {
    grid-template-columns: 1fr;
  }
}
.kv {
  font-family: var(--mono);
  font-size: 13px;
  margin: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 12px;
}
.kv dt {
  color: var(--muted);
}
.kv dd {
  margin: 0;
}
.follow {
  list-style: none;
  padding: 0;
  margin: 0;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.9;
}
.follow li::before {
  content: '› ';
  color: var(--muted);
}
.via {
  font-size: 10px;
  color: var(--muted);
}
</style>
