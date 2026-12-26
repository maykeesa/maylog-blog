import yaml from 'js-yaml'
import { lerNome } from '../../../api/_painel/regras'
import { isRaw, readMidias, semAcento, text } from '../../leitura/readMidias'
import type { BilheteSalvo } from './api'
import { DETALHES, TIPOS, type Detalhe, type Midia, type TipoMidia } from '../lib/midias'

/*
  Vai e volta entre o arquivo do bilhete (topo + texto) e os campos da tela.
  Se as mídias não mudarem, o topo é devolvido exatamente como estava.
*/

export type CampoMidia = 'autor' | 'link' | Detalhe
export type MidiaForm = { chave: number; tipo: TipoMidia; titulo: string } & Record<CampoMidia, string>

export interface Formulario {
  corpo: string
  midias: MidiaForm[]
}

const DETALHES_NOMES = Object.keys(DETALHES) as Detalhe[]
export const CAMPOS: CampoMidia[] = ['autor', ...DETALHES_NOMES, 'link']

let ultima = 0
export const midiaVazia = (tipo: TipoMidia = 'livro'): MidiaForm => ({
  chave: ++ultima, tipo, titulo: '', autor: '', temporada: '', episodio: '', capitulo: '', pagina: '', minuto: '', link: ''
})

function separar(arquivo: string): { topo: string; corpo: string } {
  const texto = arquivo.replace(/\r\n/g, '\n')
  const m = texto.match(/^---[ \t]*\n(?:([\s\S]*?)\n)?---[ \t]*(?:\n|$)/)
  return m ? { topo: m[1] ?? '', corpo: texto.slice(m[0].length).trim() } : { topo: '', corpo: texto.trim() }
}

function lerTopo(topo: string): Record<string, unknown> {
  const dados: unknown = yaml.load(topo) ?? {}
  if (!isRaw(dados)) throw new Error('o topo precisa ter campos, como "midias:"')
  return dados
}

const ehMidias = (k: string) => ['midias', 'midia'].includes(semAcento(k))

/* lança erro se o topo estiver ilegível */
export function lerArquivo(arquivo: string): Formulario {
  const { topo, corpo } = separar(arquivo)
  const campo = Object.entries(lerTopo(topo)).find(([k]) => ehMidias(k))?.[1]
  const lista: unknown[] = campo == null ? [] : Array.isArray(campo) ? campo : [campo]
  const midias = lista.filter(isRaw).map((raw) => {
    const campos = new Map(Object.entries(raw).map(([k, v]) => [semAcento(k), text(v)]))
    const tipos = Object.keys(TIPOS) as TipoMidia[]
    const m = midiaVazia(tipos.find((t) => t !== 'link' && campos.has(t)) ?? 'link')
    if (m.tipo !== 'link') m.titulo = campos.get(m.tipo) ?? ''
    for (const c of CAMPOS) m[c] = campos.get(c) ?? ''
    return m
  })
  return { corpo, midias }
}

const semChave = (midias: MidiaForm[]) => JSON.stringify(midias.map(({ chave: _, ...m }) => m))
const preenchida = (m: MidiaForm) => !!m.titulo.trim() || CAMPOS.some((c) => m[c].trim())

function escreverMidia(m: MidiaForm): Record<string, string | number> {
  const valor = (s: string) => (/^[1-9]\d{0,5}$/.test(s.trim()) ? Number(s) : s.trim())
  const campos = CAMPOS.filter((c) => m[c].trim()).map((c) => [c, valor(m[c])] as const)
  return Object.fromEntries(m.tipo === 'link' ? campos : [[m.tipo, valor(m.titulo)] as const, ...campos])
}

export function escreverArquivo({ corpo, midias }: Formulario, original = ''): string {
  const { topo } = separar(original)
  const usadas = midias.filter(preenchida)
  let novoTopo = topo
  if (semChave(usadas) !== semChave(original ? lerArquivo(original).midias : [])) {
    const outros = Object.fromEntries(Object.entries(lerTopo(topo)).filter(([k]) => !ehMidias(k)))
    const dados = { ...outros, ...(usadas.length ? { midias: usadas.map(escreverMidia) } : {}) }
    novoTopo = Object.keys(dados).length ? yaml.dump(dados, { lineWidth: -1 }).trimEnd() : ''
  }
  return `${novoTopo ? `---\n${novoTopo}\n---\n` : ''}${corpo.trim()}\n`
}

/* as mídias como o site vai entender, com os mesmos avisos do build */
export function conferir(arquivo: string): { corpo: string; midias: Midia[]; avisos: string[] } {
  const { topo, corpo } = separar(arquivo)
  return { corpo, ...readMidias(lerTopo(topo)) }
}

export const nomeDe = (caminho: string) => lerNome(caminho.split('/').pop() ?? '')
const ehRascunho = (caminho: string) => /(^|\/)_[^/]*$/.test(caminho)
export const semMarca = (caminho: string) => caminho.replace(/(^|\/)_([^/]*)$/, '$1$2')

/* um bilhete pode estar no site e ter, ao mesmo tempo, uma alteração em rascunho */
export interface Bilhete {
  chave: string // o caminho sem o _ de rascunho
  publicado?: BilheteSalvo
  rascunho?: BilheteSalvo
}

export function juntar(arquivos: BilheteSalvo[]): Bilhete[] {
  const pares = new Map<string, Bilhete>()
  for (const a of arquivos) {
    const chave = semMarca(a.caminho)
    pares.set(chave, { ...pares.get(chave), chave, [ehRascunho(a.caminho) ? 'rascunho' : 'publicado']: a })
  }
  return [...pares.values()]
}

export function agora(): { data: string; hora: string } {
  const d = new Date()
  const n = (v: number) => String(v).padStart(2, '0')
  return { data: `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`, hora: `${n(d.getHours())}:${n(d.getMinutes())}` }
}
