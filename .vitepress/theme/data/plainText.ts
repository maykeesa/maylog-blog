/* tira a marcação do markdown para virar texto puro (busca, resumo, tempo de leitura) */
export function plain(src: string): string {
  return src
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[\^[^\]]*\]:?/g, ' ')
    /* hífen só sai quando é marca de lista, linha divisória ou tabela: "livre-arbítrio" e " - " ficam */
    .replace(/^[ \t>]*[-+][ \t]+/gm, ' ')
    .replace(/:?-{2,}:?/g, ' ')
    .replace(/[#>*_`~|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/* como o plain, mas mantém as quebras de linha e, com uma linha em branco, os parágrafos */
export function plainComQuebras(src: string): string {
  return arrumarQuebras(src.replace(/```[\s\S]*?```/g, '\n\n').split('\n').map(plain).join('\n'))
}

/* espaços seguidos viram um só; entre parágrafos fica sempre uma única linha em branco */
export function arrumarQuebras(texto: string): string {
  return texto
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
