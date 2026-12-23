import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

/*
  Bilhetes: textos de poucas linhas, um arquivo por bilhete em conteudo/bilhetes/<ano>/, só com o texto.
  A data e a hora vêm do nome: 2026-12-23-2215.md (ou 202612232215.md, como o Obsidian cria).
  Nome começando com _ é rascunho: aparece no npm run dev e fica fora do site publicado.
*/

export interface BilheteFile {
  id: string // 2026-12-23-2215
  data: string // 2026-12-23
  hora: string // 22:15
  texto: string // markdown, com as quebras de linha como foram digitadas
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

/* do mais novo para o mais antigo; nome inválido e arquivo vazio ficam de fora (o checkPosts.ts avisa) */
export function readBilhetes(files: string[]): BilheteFile[] {
  return files
    .flatMap((file) => {
      const name = parseName(file)
      const texto = matter(fs.readFileSync(file, 'utf8'), {}).content.trim()
      const rascunho = path.basename(file).startsWith('_')
      return name && texto ? [{ ...name, texto, rascunho }] : []
    })
    .filter((b) => !b.rascunho || process.env.NODE_ENV !== 'production')
    .sort((a, b) => b.id.localeCompare(a.id))
}

/* no Markdown, uma quebra simples continua a linha; num bilhete ela vale como quebra */
export const withBreaks = (texto: string) => texto.replace(/([^\n])\n(?!\n)/g, '$1  \n')
