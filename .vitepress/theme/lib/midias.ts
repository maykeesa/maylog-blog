/*
  Mídias que um bilhete referencia: nomes dos tipos e dos detalhes, e o texto de cada referência.
  Usado no cartão, na imagem para stories, no feed e na leitura do topo (leitura/readMidias.ts).
*/

export const TIPOS = {
  livro: 'livro',
  filme: 'filme',
  serie: 'série',
  musica: 'música',
  album: 'álbum',
  podcast: 'podcast',
  video: 'vídeo',
  artigo: 'artigo',
  jogo: 'jogo',
  site: 'site',
  link: 'link'
}

/* na ordem em que aparecem; "#" é o valor digitado, e o espaço \u00a0 não deixa "p. 45" quebrar no meio */
export const DETALHES = {
  temporada: 'temp.\u00a0#',
  episodio: 'ep.\u00a0#',
  capitulo: 'cap.\u00a0#',
  pagina: 'p.\u00a0#',
  minuto: '#'
}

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
export function midiaResto(m: Midia): string {
  const detalhes = m.detalhes.map(({ campo, valor }) =>
    /* "12" sozinho são minutos; "12:34" já se explica */
    campo === 'minuto' && /^\d+$/.test(valor) ? `${valor}\u00a0min` : DETALHES[campo].replace('#', () => valor)
  )
  return (m.autor ? `, ${m.autor}` : '') + detalhes.map((d) => ` · ${d}`).join('')
}
