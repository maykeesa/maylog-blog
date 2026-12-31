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
  Datas no topo, que o painel escreve sozinho:
    inicio      quando o texto começou a ser escrito
    publicado   só nos bilhetes: a primeira vez no site. Em um rascunho, diz que ele já esteve lá e que, ao publicar
                de novo, volta com a mesma data e o mesmo link. "publicado: sim" vale o mesmo.
*/
export const TOPO = /^---[ \t]*\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/
const INICIO = /^inicio:[ \t]*(\S.*)\n/m
const PUBLICADO = /^publicado:[ \t]*(?:sim|true|["']?\d{4}-\d{2}-\d{2}.*)[ \t]*\n/m

const topoDe = (texto: string) => texto.match(TOPO)?.[1] ?? ''
export const inicioDe = (texto: string) => topoDe(texto).match(INICIO)?.[1].trim()
export const jaPublicado = (texto: string) => PUBLICADO.test(topoDe(texto))

/* sem valor, a linha sai */
export function marcarDatas(texto: string, { inicio, publicado }: { inicio?: string; publicado?: string }): string {
  const corpo = texto.replace(TOPO, '')
  const resto = topoDe(texto).replace(/^inicio:.*\n/m, '').replace(PUBLICADO, '')
  const topo = (inicio ? `inicio: ${inicio}\n` : '') + (publicado ? `publicado: ${publicado}\n` : '') + resto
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
