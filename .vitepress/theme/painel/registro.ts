import yaml from 'js-yaml'
import { dataValida } from '../../../api/_painel/regras'
import { isRaw, semAcento, text } from '../../leitura/readMidias'
import { separar } from './formulario'

/*
  Vai e volta entre o index.md de um registro e os campos da tela. No topo, só muda a linha do campo que foi
  mexido: comentários e campos que o painel não conhece ficam como estão.
*/

const CAMPOS = ['titulo', 'subtitulo', 'inicio', 'data', 'tema', 'tags', 'serie', 'banner', 'foco', 'contraste', 'resumo'] as const
type Campo = (typeof CAMPOS)[number]
export type RegistroForm = Record<Campo, string> & { corpo: string }

export const listaDeTags = (s: string) => [...new Set(s.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean))]

/* lança erro se o topo estiver ilegível */
export function lerRegistro(arquivo: string): RegistroForm {
  const { topo, corpo } = separar(arquivo)
  /* sem o tipo data do YAML, que transformaria 2026-02-31 em 3 de março */
  const dados: unknown = yaml.load(topo, { schema: yaml.CORE_SCHEMA }) ?? {}
  if (!isRaw(dados)) throw new Error('o topo precisa ter campos, como "titulo:"')
  const valores = new Map(Object.entries(dados).map(([k, v]) => [semAcento(k), Array.isArray(v) ? v.map(text).filter(Boolean).join(', ') : text(v)]))
  const campos = Object.fromEntries(CAMPOS.map((c) => [c, valores.get(c) ?? ''])) as Record<Campo, string>
  return { ...campos, corpo }
}

function escrito(campo: Campo, valor: string): string {
  if (campo === 'tags') return yaml.dump(listaDeTags(valor), { flowLevel: 0, lineWidth: -1 }).trim()
  if ((campo === 'data' || campo === 'inicio') && dataValida(valor)) return valor
  return yaml.dump(valor.replace(/\s+/g, ' '), { lineWidth: -1 }).trim()
}

/* a linha do campo, com as de baixo quando o valor continua nelas */
const linhaDe = (campo: Campo) => new RegExp(`^${campo === 'serie' ? 's[eé]rie' : campo}:.*\\n(?:(?:[ \\t]+\\S.*|- .*)\\n)*`, 'm')

function trocarCampo(topo: string, campo: Campo, valor: string): string {
  const linha = valor.trim() ? `${campo}: ${escrito(campo, valor.trim())}\n` : ''
  if (linhaDe(campo).test(topo)) return topo.replace(linhaDe(campo), () => linha)
  if (!linha) return topo
  /* campo novo: depois do que vem antes dele na ordem de sempre */
  const anterior = CAMPOS.slice(0, CAMPOS.indexOf(campo)).reverse().find((c) => linhaDe(c).test(topo))
  return anterior ? topo.replace(linhaDe(anterior), (l) => l + linha) : linha + topo
}

export function escreverRegistro(form: RegistroForm, original = ''): string {
  const antes = lerRegistro(original)
  let topo = separar(original).topo.replace(/\n*$/, '\n').replace(/^\n/, '')
  for (const c of CAMPOS) if (form[c].trim() !== antes[c]) topo = trocarCampo(topo, c, form[c])
  return `---\n${topo}---\n\n${form.corpo.trim()}\n`
}
