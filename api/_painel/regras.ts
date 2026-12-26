/*
  Regras que o painel e o build do site dividem: o nome dos bilhetes e as imagens citadas no texto.
  Sem nenhum import, para servir na função da Vercel, no build e no navegador.
*/

const NOME = /^_?(\d{4})-?(\d{2})-?(\d{2})[ T_-]?(\d{2})[h:.-]?(\d{2})\.md$/

export interface NomeBilhete {
  id: string // 2026-12-23-2215
  data: string // 2026-12-23
  hora: string // 22:15
}

/* só o nome do arquivo, sem a pasta */
export function lerNome(nome: string): NomeBilhete | undefined {
  const m = nome.match(NOME)
  if (!m) return undefined
  const [, ano, mes, dia, h, min] = m
  const data = `${ano}-${mes}-${dia}`
  const d = new Date(`${data}T${h}:${min}:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 16) !== `${data}T${h}:${min}`) return undefined
  return { id: `${data}-${h}${min}`, data, hora: `${h}:${min}` }
}

/* ![descrição](imagens/foto.jpg); vai até a extensão, então aceita espaços e parênteses no nome: "foto (1).jpg" */
export const IMAGEM = /!\[([^\]]*)\]\(\s*<?((?:(?!\]\().)+?\.(?:jpe?g|png|webp|gif))>?\s*\)/gi

/*
  "publicado: sim" no topo de um rascunho diz que ele já esteve no site: ao publicar de novo, volta com a
  data e o link da primeira vez. O painel põe e tira essa linha sozinho.
*/
export const TOPO = /^---[ \t]*\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/
const MARCA = /^publicado:[ \t]*(?:sim|true)[ \t]*\n/m

export const jaPublicado = (texto: string) => MARCA.test(texto.match(TOPO)?.[1] ?? '')

export function marcarPublicado(texto: string, sim: boolean): string {
  const m = texto.match(TOPO)
  const corpo = m ? texto.slice(m[0].length) : texto
  const topo = (sim ? 'publicado: sim\n' : '') + (m?.[1] ?? '').replace(MARCA, '')
  return topo.trim() ? `---\n${topo}---\n${corpo}` : corpo
}

/* o endereço de um registro, a partir do título: "A paixão sempre será" → a-paixao-sempre-sera */
export function enderecoDe(titulo: string): string {
  const s = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    /* título longo: corta em uma palavra inteira */
    .replace(/^(.{1,60})(?:-.*)$/, (tudo, inicio: string) => (tudo.length > 60 ? inicio : tudo))
    .slice(0, 60)
  return COMO_NUMERO.test(`${s}-`) ? `n-${s}` : s
}

/* três algarismos e hífen no começo são o número do registro */
const COMO_NUMERO = /^\d{3}-/
export const enderecoValido = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 80 && !COMO_NUMERO.test(`${s}-`)

export function dataValida(iso: string): boolean {
  const d = new Date(`${iso}T12:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso
}
