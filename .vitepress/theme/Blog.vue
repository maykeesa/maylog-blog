<script setup lang="ts">
import { computed, watch } from 'vue'
import { Content, useData, useRoute } from 'vitepress'
import { useSearch } from './composables/useSearch'
import { t, entries } from './lib/textos'
import { data as posts } from './data/posts.data'
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import SearchBox from './components/SearchBox.vue'
import SearchResults from './components/SearchResults.vue'
import HoverPeek from './components/HoverPeek.vue'
import Home from './pages/Home.vue'
import Post from './pages/Post.vue'
import Archive from './pages/Archive.vue'
import About from './pages/About.vue'
import Bilhete from './pages/Bilhete.vue'
import Bilhetes from './pages/Bilhetes.vue'
import NotFound from './pages/NotFound.vue'

/* O blog inteiro: topo, busca, a página do endereço e o rodapé. O painel fica fora daqui (Layout.vue). */
const { layout } = defineProps<{ layout: string }>()
const { page } = useData()
const route = useRoute()
const { query, clear } = useSearch()

const searching = computed(() => query.value.trim().length > 0)

/* trocar de página limpa a busca */
watch(
  () => route.path,
  () => clear()
)

/* "desde AAAA" sai do primeiro post; "última atualização" sai do mais recente */
const since = computed(() => posts[posts.length - 1]?.ano)
const footline = computed(() => {
  const last = posts[0]
  const date = last ? last.data.split('-').reverse().join('.') : ''
  const upd = last ? `${t('foot.updated')}: ${date} · ` : ''
  return `${upd}${entries(posts.length)} · ${t('foot.privacy')}`
})
</script>

<template>
  <div class="wrap">
    <SiteHeader :since="since">
      <template #search><SearchBox /></template>
    </SiteHeader>
    <SearchResults v-if="searching" />
    <main v-show="!searching">
      <NotFound v-if="page.isNotFound" />
      <Home v-else-if="layout === 'home'" />
      <Post v-else-if="layout === 'post'" />
      <Archive v-else-if="layout === 'arquivo'" />
      <Bilhete v-else-if="layout === 'bilhete'" />
      <Bilhetes v-else-if="layout === 'bilhetes'" />
      <About v-else-if="layout === 'sobre'" />
      <Content v-else />
    </main>
    <SiteFooter :footline="footline" />
  </div>
  <HoverPeek />
</template>
