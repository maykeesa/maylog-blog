import fs from 'node:fs'
import path from 'node:path'
import { safeDecode } from '../theme/lib/safeDecode'

/*
  Imagem que representa o post na janelinha, nos relacionados, nos stories e na prévia
  do link: o banner ou, sem ele, a primeira imagem do texto. Devolve o caminho relativo à pasta do post.
*/
export function coverOf(postDir: string, body: string, banner?: string): string | undefined {
  if (banner) return banner
  /* imagens dentro de blocos de código são exemplos, não imagens do post */
  const text = body.replace(/^(```|~~~)[\s\S]*?^\1/gm, '')
  for (const [, src] of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/g)) {
    if (/^([a-z]+:)?\/\//i.test(src) || !/\.(jpe?g|png|webp)$/i.test(src)) continue
    const rel = path.posix.normalize(safeDecode(src))
    if (!rel.startsWith('..') && !rel.startsWith('/') && fs.existsSync(path.join(postDir, rel))) return rel
  }
  return undefined
}
