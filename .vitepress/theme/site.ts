/*
  Tipos do conteúdo do site. Os valores ficam no conteudo/site.yml:
  edite lá, não aqui. Nos componentes, use `import { data as site } from '../data/site.data'`.
*/

export interface Rede {
  assunto: string
  nome: string
  usuario: string
  url: string
}

export interface Par {
  rotulo: string
  valor: string
}

/* períodos do stats.fm: 7 dias, 4 semanas, 6 meses e desde sempre */
export type Periodo = 'days' | 'weeks' | 'months' | 'lifetime'

export interface Statsfm {
  usuario: string
  periodo: Periodo
}

/* item do bloco agora: com `statsfm`, o valor vira o artista mais ouvido no período */
export interface ItemAgora extends Par {
  statsfm?: Statsfm
}

export interface Site {
  nome: string
  autor: string
  url: string
  frase: string
  agora: { atualizado: string; itens: ItemAgora[] }
  previa: { imagem: 'pontilhado' | 'foto' | 'foto-pb' }
  acompanho: { nome: string; onde: string; url: string }[]
  redes: Rede[]
  contato: { email: string }
  contador: { url: string; base: number }
  comentarios: { ativo: boolean; repo: string; repoId: string; categoria: string; categoriaId: string }
  ficha: Par[]
  colofao: Par[]
}
