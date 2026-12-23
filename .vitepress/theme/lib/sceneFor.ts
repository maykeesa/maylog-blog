import type { Post } from '../data/posts.data'
import { HOME_SCENES } from './scenes'

/* Post sem banner e sem imagem no texto ganha sempre a mesma cena pontilhada, escolhida pelo número. */
export function sceneFor(p: Pick<Post, 'n'>): string {
  const n = parseInt(p.n, 10) || 0
  return HOME_SCENES[n % HOME_SCENES.length] ?? 'mar'
}
