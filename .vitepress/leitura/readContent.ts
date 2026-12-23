import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import type { ItemAgora, Par, Periodo, Rede, Site } from '../theme/site'
import { yesNo } from './yesNo'

/*
  Lê o conteudo/site.yml e devolve no formato que o tema usa.
  Roda no Node (config, feed, OG e o data loader site.data.ts).
*/

export const CONTENT_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../conteudo/site.yml')

type Raw = Record<string, unknown>

const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date)

const str = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '' : String(v))
const opt = (v: unknown) => (v == null || v === '' ? undefined : str(v))

/* bloco com campos dentro (site:, agora:…); vazio ou ausente vira um bloco sem campos */
function block(v: unknown, name: string): Raw {
  if (v == null) return {}
  if (!isRaw(v)) throw new Error(`[maylog] conteudo/site.yml: "${name}" precisa ter os campos embaixo, um por linha`)
  return v
}

/* lista de itens (redes:, ficha:…); vazia ou ausente vira [] */
function list<T>(v: unknown, name: string, to: (item: Raw) => T): T[] {
  if (v == null) return []
  if (!Array.isArray(v)) throw new Error(`[maylog] conteudo/site.yml: "${name}" precisa ser uma lista, com "- " no começo de cada item`)
  return v.map((item: unknown, i) => {
    if (!isRaw(item)) throw new Error(`[maylog] conteudo/site.yml: o item ${i + 1} de "${name}" está sem os campos (nome: valor)`)
    return to(item)
  })
}

const toPar = (p: Raw): Par => ({
  rotulo: str(p.rotulo),
  valor: str(p.valor),
  rotuloEn: opt(p.rotulo_en),
  valorEn: opt(p.valor_en)
})

const toRede = (r: Raw): Rede => ({
  assunto: str(r.assunto),
  nome: str(r.nome),
  usuario: str(r.usuario),
  usuarioEn: opt(r.usuario_en),
  url: str(r.url)
})

const IMAGENS = ['pontilhado', 'foto', 'foto-pb'] as const satisfies readonly Site['previa']['imagem'][]

const PERIODOS: Record<string, Periodo> = { '4 semanas': 'weeks', '6 meses': 'months', sempre: 'lifetime' }

/* item do bloco agora; sem período, valem 4 semanas */
function toAgora(p: Raw, avisos: string[]): ItemAgora {
  const usuario = opt(p.statsfm)
  if (!usuario) return toPar(p)
  const pedido = opt(p.periodo) ?? '4 semanas'
  const periodo = Object.entries(PERIODOS).find(([nome]) => nome === pedido.trim().toLowerCase())?.[1]
  if (!periodo) avisos.push(`periodo "${pedido}" não existe em "${str(p.rotulo)}"; ficou 4 semanas. Use ${Object.keys(PERIODOS).join(', ')}`)
  return { ...toPar(p), statsfm: { usuario, periodo: periodo ?? 'weeks' } }
}

function load(file: string): Raw {
  try {
    return block(yaml.load(fs.readFileSync(file, 'utf8')), 'conteudo/site.yml')
  } catch (e) {
    throw new Error(`[maylog] não deu para ler o conteudo/site.yml: ${e instanceof Error ? e.message : String(e)}`)
  }
}

function parse(raw: Raw): { site: Site; avisos: string[] } {
  const avisos: string[] = []
  const s = block(raw.site, 'site')
  const agora = block(raw.agora, 'agora')
  const contador = block(raw.contador, 'contador')
  const pedida = opt(block(raw.previa, 'previa').imagem)
  const imagem = IMAGENS.find((i) => i === pedida)
  if (pedida && !imagem) avisos.push(`previa.imagem "${pedida}" não existe; ficou pontilhado. Use ${IMAGENS.join(', ')}`)
  const com = block(raw.comentarios, 'comentarios')
  const ligado = yesNo(com.ativo)
  if (opt(com.ativo) && ligado === undefined) avisos.push(`comentarios.ativo "${str(com.ativo)}" não existe; ficou desligado. Use sim ou não`)
  const faltam = ['repo', 'repo_id', 'categoria', 'categoria_id'].filter((k) => !opt(com[k]))
  if (ligado && faltam.length) avisos.push(`os comentários ficaram desligados: falta preencher ${faltam.join(', ')} em "comentarios"`)
  const site: Site = {
    nome: str(s.nome || 'maylog'),
    autor: str(s.autor),
    url: str(s.url),
    frase: str(s.frase),
    fraseEn: str(s.frase_en || s.frase),
    agora: { atualizado: str(agora.atualizado), itens: list(agora.itens, 'agora.itens', (p) => toAgora(p, avisos)) },
    previa: { imagem: imagem ?? 'pontilhado' },
    acompanho: list(raw.acompanhando, 'acompanhando', (c) => ({ nome: str(c.nome), onde: str(c.onde), url: str(c.url) })),
    redes: list(raw.redes, 'redes', toRede),
    contato: { email: str(block(raw.contato, 'contato').email) },
    contador: { url: str(contador.url), base: Number(contador.base) || 0 },
    comentarios: {
      ativo: ligado === true && !faltam.length,
      repo: str(com.repo),
      repoId: str(com.repo_id),
      categoria: str(com.categoria),
      categoriaId: str(com.categoria_id)
    },
    ficha: list(raw.ficha, 'ficha', toPar),
    colofao: list(raw.colofao, 'colofao', toPar)
  }
  return { site, avisos }
}

export const readContent = (file = CONTENT_FILE): Site => parse(load(file)).site

/* valores que o conteudo/site.yml tem e o site não conhece (mostrados pelo checkPosts.ts) */
export const checkContent = (file = CONTENT_FILE): string[] => parse(load(file)).avisos
