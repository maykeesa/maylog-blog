import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { Post } from '../data/posts.data'
import { useI18n } from './useI18n'

/*
  As partes da série de um post, na ordem do número da pasta. Post sem série devolve uma lista vazia.
  Rascunho não tem número (vale 000) e fica no fim, em ordem alfabética da pasta.
*/
const ordem = (p: Post) => (p.n === '000' ? Infinity : Number(p.n))

export function useSerie(post: MaybeRefOrGetter<Post>) {
  const { posts } = useI18n()

  const partes = computed(() => {
    const { serieId } = toValue(post)
    return serieId ? posts.value.filter((p) => p.serieId === serieId).sort((a, b) => ordem(a) - ordem(b) || a.slug.localeCompare(b.slug)) : []
  })
  const indice = computed(() => partes.value.findIndex((p) => p.slug === toValue(post).slug))
  const anterior = computed<Post | undefined>(() => partes.value[indice.value - 1])
  const proxima = computed<Post | undefined>(() => partes.value[indice.value + 1])

  return { partes, indice, anterior, proxima }
}
