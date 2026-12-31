import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { data as posts, type Post } from '../data/posts.data'

/*
  As partes da série de um post, na ordem do número da pasta. Post sem série devolve uma lista vazia.
  Rascunho não tem número (vale 000) e fica no fim, em ordem alfabética da pasta.
*/
const ordem = (p: Post) => (p.n === '000' ? Infinity : Number(p.n))

export function useSerie(post: MaybeRefOrGetter<Post>) {
  
  const partes = computed(() => {
    const { serieId } = toValue(post)
    return serieId ? posts.filter((p) => p.serieId === serieId).sort((a, b) => ordem(a) - ordem(b) || a.slug.localeCompare(b.slug)) : []
  })
  const indice = computed(() => partes.value.findIndex((p) => p.slug === toValue(post).slug))
  const anterior = computed<Post | undefined>(() => partes.value[indice.value - 1])
  const proxima = computed<Post | undefined>(() => partes.value[indice.value + 1])

  return { partes, indice, anterior, proxima }
}
