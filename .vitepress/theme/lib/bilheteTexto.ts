/* Regras do texto dos bilhetes que valem no build e na prévia do painel. */

/* o texto sem as imagens e as legendas delas (a linha em itálico logo embaixo) */
export const semImagens = (texto: string) => texto.replace(/!\[[^\]]*\]\([^)]*\)(\s*\n\s*\*[^*\n]+\*(?=\s*(\n|$)))?/g, '').trim()

/* no Markdown, uma quebra simples continua a linha; num bilhete ela vale como quebra */
export const withBreaks = (texto: string) => texto.replace(/([^\n])\n(?!\n)/g, '$1  \n')

/* uma citação que termina com "— autor": o texto sem essa linha e o autor */
export function separarAutor(texto: string): { corpo: string; autor?: string } {
  const m = texto.match(/(?:^|\n)[>\s]*—\s*([^\n]+)$/)
  return m ? { corpo: texto.slice(0, m.index), autor: m[1] } : { corpo: texto }
}

/* imagens seguidas viram uma galeria */
export const galerias = (html: string) =>
  html.replace(/(?:<figure>(?:(?!<\/figure>)[\s\S])*<\/figure>\s*){2,}/g, (g) => `<div class="galeria">${g}</div>\n`)

/* o começo do texto, sem partir uma palavra */
export const comeco = (texto: string, max: number) => (texto.length > max ? texto.slice(0, max).replace(/\s+\S*$/, '') + '…' : texto)
