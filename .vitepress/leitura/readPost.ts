import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { yesNo } from './yesNo'

/*
  Leitor único do topo dos posts (index.md). Lista, janelinha, feed, busca e
  prévia do link passam por aqui, então todos entendem os campos do mesmo jeito.
  O que não dá para entender vira um aviso em `avisos`, ou um erro em `erro` quando o post não
  pode ser publicado assim. Quem mostra os dois é o checkPosts.ts.
*/

const FOCO = { topo: 0, esquerda: 0, centro: 0.5, base: 1, direita: 1 }
const CONTRASTES = ['baixo', 'normal', 'alto'] as const
export type Contraste = (typeof CONTRASTES)[number]

export interface PostFields {
  titulo?: string
  subtitulo?: string
  resumo?: string
  data?: string // 2026-11-13
  inicio?: string // quando começou a ser escrito
  tema?: string
  serie?: string
  tags: string[]
  banner?: string
  foco?: number // 0 (topo ou esquerda) a 1 (base ou direita)
  contraste?: Contraste
  comentarios: boolean // sem o campo, o post aceita comentários
}

export interface ParsedPost {
  campos: PostFields
  content: string
  avisos: string[]
  erro?: string
}

/* campo vazio conta como não preenchido */
function text(v: unknown): string | undefined {
  if (v == null) return undefined
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v).trim()
  return s || undefined
}

const realDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso
}

/* `typed` é o topo como foi digitado: o YAML transforma 2026-02-31 em 3 de março sem reclamar */
function parseDate(v: unknown, typed: string, campo = 'data'): { data: string } | { erro: string } {
  const s = text(v)
  if (!s) return { erro: 'falta a data. Use data: AAAA-MM-DD' }
  const plainDate = typed.match(new RegExp(`^${campo}:\\s*(\\d{4}-\\d{2}-\\d{2})\\s*(?:#.*)?$`, 'm'))?.[1]
  const iso = plainDate ?? s.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
  if (iso && realDate(iso)) return { data: iso }
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const guess = br && `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`
  return { erro: `${campo} "${plainDate ?? s}" inválida. Use ${guess && realDate(guess) ? guess : 'o formato AAAA-MM-DD'}` }
}

/* aceita [ia, vue] e também ia, vue */
function parseTags(v: unknown): string[] {
  const list: unknown[] = Array.isArray(v) ? v : (text(v)?.split(',') ?? [])
  return list.map(text).filter((t) => t !== undefined)
}

function parseFoco(s: string): number | undefined {
  const named = Object.entries(FOCO).find(([k]) => k === s.toLowerCase())
  if (named) return named[1]
  const n = /^\d+(\.\d+)?%?$/.test(s) ? parseFloat(s) : NaN
  return n >= 0 && n <= 100 ? n / 100 : undefined
}

export function parsePost(md: string): ParsedPost {
  /* o {} desliga o cache do gray-matter, que devolveria um topo vazio depois de um erro de YAML */
  const { data: raw, content, matter: typed }: { data: Record<string, unknown>; content: string; matter: string } = matter(md, {})
  const avisos: string[] = []
  const date = parseDate(raw.data, typed)

  const inicio = text(raw.inicio) ? parseDate(raw.inicio, typed, 'inicio') : undefined
  if (inicio && 'erro' in inicio) avisos.push(`${inicio.erro}. O post ficou só com a data de publicação`)

  const focoText = text(raw.foco)
  const foco = focoText === undefined ? undefined : parseFoco(focoText)
  if (focoText !== undefined && foco === undefined) {
    avisos.push(`foco "${focoText}" não existe; o corte ficou automático. Use ${Object.keys(FOCO).join(', ')} ou de 0 a 100`)
  }
  const contrasteText = text(raw.contraste)
  const contraste = CONTRASTES.find((c) => c === contrasteText?.toLowerCase())
  if (contrasteText !== undefined && !contraste) {
    avisos.push(`contraste "${contrasteText}" não existe; ficou automático. Use ${CONTRASTES.join(', ')}`)
  }

  const comentariosText = text(raw.comentarios)
  const comentarios = yesNo(raw.comentarios)
  if (comentariosText !== undefined && comentarios === undefined) {
    avisos.push(`comentarios "${comentariosText}" não existe; o post ficou com comentários. Use sim ou não`)
  }

  return {
    campos: {
      titulo: text(raw.titulo),
      subtitulo: text(raw.subtitulo),
      resumo: text(raw.resumo),
      data: 'data' in date ? date.data : undefined,
      inicio: inicio && 'data' in inicio ? inicio.data : undefined,
      tema: text(raw.tema),
      serie: text(raw.serie ?? raw['série']),
      tags: parseTags(raw.tags),
      banner: text(raw.banner),
      foco,
      contraste,
      comentarios: comentarios ?? true
    },
    content,
    avisos,
    erro: 'erro' in date ? date.erro : undefined
  }
}

export function readPost(file: string): ParsedPost {
  try {
    return parsePost(fs.readFileSync(file, 'utf8'))
  } catch (e) {
    const where = path.relative(process.cwd(), file).replace(/\\/g, '/')
    throw new Error(`[maylog] não deu para ler o topo de ${where}: ${e instanceof Error ? e.message : String(e)}`)
  }
}
