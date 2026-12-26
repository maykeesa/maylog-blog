import { onMounted, watch } from 'vue'
import { useRoute } from 'vitepress'

/*
  Uma aba aberta antes de uma publicação guarda a lista antiga de textos (título, subtítulo, tags).
  Ao navegar, o VitePress percebe que a página mudou, busca o mapa novo de arquivos e mostra o texto novo
  com esses dados antigos. Quando o mapa é trocado, a página é recarregada para vir tudo da mesma versão.
*/
export function useSiteAtualizado() {
  const route = useRoute()
  onMounted(() => {
    const mapa = () => (window as { __VP_HASH_MAP__?: object }).__VP_HASH_MAP__
    const aoAbrir = mapa()
    watch(
      () => route.path,
      () => {
        if (mapa() !== aoAbrir) location.reload()
      },
      { flush: 'post' }
    )
  })
}
