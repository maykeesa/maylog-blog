import type { Lang } from './i18n'

/*
  Mídias que um bilhete referencia: nomes dos tipos e dos detalhes, e o texto de cada referência.
  Usado no cartão, na imagem para stories, no feed e na leitura do topo (leitura/readMidias.ts).
*/

export const TIPOS = {
  livro: { pt: 'livro', en: 'book' },
  filme: { pt: 'filme', en: 'film' },
  serie: { pt: 'série', en: 'series' },
  musica: { pt: 'música', en: 'song' },
  album: { pt: 'álbum', en: 'album' },
  podcast: { pt: 'podcast', en: 'podcast' },
  video: { pt: 'vídeo', en: 'video' },
  artigo: { pt: 'artigo', en: 'article' },
  jogo: { pt: 'jogo', en: 'game' },
  site: { pt: 'site', en: 'site' },
  link: { pt: 'link', en: 'link' }
} as const satisfies Record<string, Record<Lang, string>>

/* na ordem em que aparecem; "#" é o valor digitado, e o espaço \u00a0 não deixa "p. 45" quebrar no meio */
export const DETALHES = {
  temporada: { pt: 'temp.\u00a0#', en: 'season\u00a0#' },
  episodio: { pt: 'ep.\u00a0#', en: 'ep.\u00a0#' },
  capitulo: { pt: 'cap.\u00a0#', en: 'ch.\u00a0#' },
  pagina: { pt: 'p.\u00a0#', en: 'p.\u00a0#' },
  minuto: { pt: '#', en: '#' }
} as const satisfies Record<string, Record<Lang, string>>

export type TipoMidia = keyof typeof TIPOS
export type Detalhe = keyof typeof DETALHES

export interface Midia {
  tipo: TipoMidia
  titulo: string
  autor?: string
  detalhes: { campo: Detalhe; valor: string }[]
  link?: string
}

/* ", Albert Camus · cap. 2 · p. 45": o que vem depois do título */
export function midiaResto(m: Midia, lang: Lang): string {
  const detalhes = m.detalhes.map(({ campo, valor }) =>
    /* "12" sozinho são minutos; "12:34" já se explica */
    campo === 'minuto' && /^\d+$/.test(valor) ? `${valor}\u00a0min` : DETALHES[campo][lang].replace('#', () => valor)
  )
  return (m.autor ? `, ${m.autor}` : '') + detalhes.map((d) => ` · ${d}`).join('')
}
