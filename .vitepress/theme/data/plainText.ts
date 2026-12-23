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
