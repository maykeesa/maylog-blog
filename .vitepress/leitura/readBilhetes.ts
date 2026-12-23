import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import yaml from 'js-yaml'
import type { Midia } from '../theme/lib/midias'
import { readImagens, type Imagem } from './readImagens'
import { readMidias } from './readMidias'

/*
  Bilhetes: textos de poucas linhas, um arquivo por bilhete em conteudo/bilhetes/<ano>/, só com o texto.
  O topo é opcional e serve para as mídias citadas (readMidias.ts).
  A data e a hora vêm do nome: 2026-12-23-2215.md (ou 202612232215.md, como o Obsidian cria).
  Nome começando com _ é rascunho: aparece no npm run dev e fica fora do site publicado.
*/

export interface BilheteFile {
  id: string // 2026-12-23-2215
  data: string // 2026-12-23
  hora: string // 22:15
  texto: string // markdown, com as quebras de linha como foram digitadas
  midias: Midia[]
  imagens: Imagem[]
  rascunho: boolean
}

const NOME = /^_?(\d{4})-?(\d{2})-?(\d{2})[ T_-]?(\d{2})[h:.-]?(\d{2})\.md$/

export function parseName(file: string): { id: string; data: string; hora: string } | undefined {
  const m = path.basename(file).match(NOME)
  if (!m) return undefined
  const [, ano, mes, dia, h, min] = m
  const data = `${ano}-${mes}-${dia}`
  const d = new Date(`${data}T${h}:${min}:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 16) !== `${data}T${h}:${min}`) return undefined
  return { id: `${data}-${h}${min}`, data, hora: `${h}:${min}` }
}

export function bilheteFiles(root: string): string[] {
  const dir = path.join(root, 'conteudo/bilhetes')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.md') && !path.basename(f).startsWith('.'))
    .map((f) => path.join(dir, f))
}

/* no js-yaml do gray-matter, que é antigo, "minuto: 1:23" viraria o número 83 */
const engines = { yaml: (s: string) => (yaml.load(s) ?? {}) as object }

/* texto, mídias e imagens de um arquivo; quem mostra os avisos e o erro é o checkPosts.ts */
export function parseBilhete(file: string): { texto: string; midias: Midia[]; imagens: Imagem[]; avisos: string[]; erro?: string } {
  try {
    const { data, content }: { data: Record<string, unknown>; content: string } = matter(fs.readFileSync(file, 'utf8'), { engines })
    const { texto, imagens, erros } = readImagens(content.trim(), path.dirname(file))
    return { texto, imagens, ...readMidias(data), erro: erros.join('; ') || undefined }
  } catch (e) {
    const motivo = (e instanceof Error ? e.message : String(e)).split('\n')[0]
    return { texto: '', midias: [], imagens: [], avisos: [], erro: `não deu para ler o topo (${motivo}). Título com ":" precisa de aspas, como livro: "Duna: parte 1"` }
  }
}

/* do mais novo para o mais antigo; nome inválido, topo ilegível e arquivo vazio ficam de fora (o checkPosts.ts avisa) */
export function readBilhetes(files: string[]): BilheteFile[] {
  return files
    .flatMap((file) => {
      const name = parseName(file)
      const { texto, midias, imagens } = parseBilhete(file)
      const rascunho = path.basename(file).startsWith('_')
      return name && texto ? [{ ...name, texto, midias, imagens, rascunho }] : []
    })
    .filter((b) => !b.rascunho || process.env.NODE_ENV !== 'production')
    .sort((a, b) => b.id.localeCompare(a.id))
}

/* no Markdown, uma quebra simples continua a linha; num bilhete ela vale como quebra */
export const withBreaks = (texto: string) => texto.replace(/([^\n])\n(?!\n)/g, '$1  \n')
