<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, watch } from 'vue'
import { useData } from 'vitepress'
import { startAnchorScroll, startSmoothScroll, stopAnchorScroll, stopSmoothScroll } from './composables/useSmoothScroll'
import { useSiteAtualizado } from './composables/useSiteAtualizado'
import { useTheme } from './composables/useTheme'
import { applyFavicon } from './lib/favicon'
import Blog from './Blog.vue'

/*
  Escolhe entre o blog e o painel, e cuida do que vale para os dois.
  Aqui não entra a lista de textos (data/*.data.ts): no npm run dev, cada texto salvo troca essa lista e remonta
  quem a usa, e o painel voltaria ao começo no meio da escrita.
*/

/* o painel só é baixado por quem abre /admin */
const Painel = defineAsyncComponent(() => import('./painel/Painel.vue'))

const { frontmatter, page } = useData()
const layout = computed<string>(() => frontmatter.value.layout || (page.value.relativePath.startsWith('posts/') ? 'post' : 'page'))
useSiteAtualizado()

/* o ícone da aba segue o tema e muda ao entrar no painel ou sair dele */
const { theme } = useTheme()
const trocarIcone = () => applyFavicon(theme.value, layout.value === 'painel' ? 'janela' : 'm')
onMounted(trocarIcone)
watch([theme, layout], trocarIcone)

onMounted(() => {
  startSmoothScroll()
  startAnchorScroll()
})
onBeforeUnmount(() => {
  stopSmoothScroll()
  stopAnchorScroll()
})
</script>

<template>
  <ClientOnly v-if="layout === 'painel'"><Painel /></ClientOnly>
  <Blog v-else :layout="layout" />
</template>
