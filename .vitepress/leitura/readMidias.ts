import { DETALHES, TIPOS, type Detalhe, type Midia, type TipoMidia } from '../theme/lib/midias'

/*
  Lê o campo "midias" do topo de um bilhete:

    midias:
      - livro: O Estrangeiro
        autor: Albert Camus
        capitulo: 2
        pagina: 45

  O que não dá para entender vira aviso, e o resto da mídia continua valendo.
*/

type Raw = Record<string, unknown>

/* "Página" e "pagina" são o mesmo campo */
export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
export const text = (v: unknown) => (v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).trim())
export const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date)

const isTipo = (k: string): k is TipoMidia => Object.hasOwn(TIPOS, k)
const NOMES = Object.keys(DETALHES) as Detalhe[]

function webUrl(s: string): URL | undefined {
  if (!/^https?:\/\//i.test(s) || !URL.canParse(s)) return undefined
  return new URL(s)
}

/* "1:23" → 83, "1:02:03" → 3723, "12" → 720 (minutos); num trecho "1:23-1:40", vale o começo */
function seconds(minuto: string): number | undefined {
  const m = minuto.match(/^(?:(\d+):)?(\d+):(\d{2})(?!\d)/)
  if (m) return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
  return /^\d+$/.test(minuto) ? Number(minuto) * 60 : undefined
}

/* no YouTube, o link já abre no minuto citado */
function atMinute(url: URL, minuto?: string): string {
  const s = minuto && seconds(minuto)
  if (s && /(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname) && !url.searchParams.has('t')) url.searchParams.set('t', `${s}s`)
  return url.href
}

function readMidia(raw: unknown, n: number, avisos: string[]): Midia[] {
  if (!isRaw(raw)) {
    avisos.push(`a mídia ${n} está sem o tipo. Use, por exemplo, "- livro: título"`)
    return []
  }
  const campos = new Map(Object.entries(raw).map(([k, v]) => [semAcento(k), text(v)]))
  const chaves = [...campos.keys()]
  const tipo = chaves.filter(isTipo).find((k) => k !== 'link') ?? (campos.has('link') ? 'link' : undefined)
  if (!tipo) {
    avisos.push(`a mídia ${n} não tem um tipo conhecido e ficou de fora. Use ${Object.keys(TIPOS).join(', ')}`)
    return []
  }
  for (const k of chaves) {
    if (k !== tipo && !['autor', 'link', ...NOMES].includes(k)) avisos.push(`mídia ${n}: o campo "${k}" não existe. Use autor, link, ${NOMES.join(', ')}`)
  }
  const typed = campos.get('link')
  const url = typed ? webUrl(typed) : undefined
  if (typed && !url) avisos.push(`mídia ${n}: o link "${typed}" precisa ser um endereço completo, com https://`)

  const titulo = tipo === 'link' ? url?.hostname.replace(/^www\./, '') : campos.get(tipo)
  if (!titulo) {
    if (tipo !== 'link') avisos.push(`a mídia ${n} (${tipo}) está sem título e ficou de fora`)
    return []
  }
  return [
    {
      tipo,
      titulo,
      autor: campos.get('autor') || undefined,
      detalhes: NOMES.flatMap((campo) => {
        const valor = campos.get(campo)
        return valor ? [{ campo, valor }] : []
      }),
      link: url && atMinute(url, campos.get('minuto'))
    }
  ]
}

export function readMidias(topo: Raw): { midias: Midia[]; avisos: string[] } {
  const avisos: string[] = []
  const campo = Object.entries(topo).find(([k]) => ['midias', 'midia'].includes(semAcento(k)))?.[1]
  if (campo == null) return { midias: [], avisos }
  /* uma mídia só pode vir sem o "- " */
  const lista: unknown[] = Array.isArray(campo) ? campo : [campo]
  return { midias: lista.flatMap((m, i) => readMidia(m, i + 1, avisos)), avisos }
}
