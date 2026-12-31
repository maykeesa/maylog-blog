import { type Armazem, Falha } from './armazem.js'
import * as daPastaBilhetes from './bilhetes.js'
import { caminhoDeFoto, type Original, type Resposta, type TextoSalvo } from './comum.js'
import * as daPastaPosts from './registros.js'
import { abrirSite, salvarSite } from './site.js'

/* Os endereços do painel, sem saber onde os textos ficam: valem para a Vercel e para o npm run dev. */

const semCache = { 'Cache-Control': 'no-store' }
export const json = (corpo: unknown, status = 200, extra: HeadersInit = {}) =>
  Response.json(corpo, { status, headers: { ...semCache, ...Object.fromEntries(new Headers(extra)) } })

/* toda falha vira { erro } com uma frase que o painel mostra */
export async function responder(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof Falha) return json({ erro: e.message }, e.status)
    console.error('[painel]', e)
    return json({ erro: 'Algo deu errado ao falar com o GitHub. Tente de novo.' }, 502)
  }
}

/* só a própria página pode gravar: outro site aberto no mesmo navegador é barrado */
export function conferirOrigem(request: Request) {
  const origem = request.headers.get('origin')
  if (!origem || !URL.canParse(origem) || new URL(origem).host !== request.headers.get('host')) throw new Falha(403, 'Pedido recusado.')
}

interface Regras {
  listar(armazem: Armazem): Promise<TextoSalvo[]>
  salvar(armazem: Armazem, corpo: unknown): Promise<Resposta>
  apagar(armazem: Armazem, original: Original): Promise<{ sairam: string[] }>
}

const rotaDe = ({ listar, salvar, apagar }: Regras) => async (request: Request, armazem: Armazem): Promise<Response> => {
  if (request.method === 'GET') return json(await listar(armazem))
  conferirOrigem(request)
  if (request.method === 'POST') {
    const corpo: unknown = await request.json().catch(() => undefined)
    return json(await salvar(armazem, corpo))
  }
  if (request.method === 'DELETE') {
    const busca = new URL(request.url).searchParams
    return json(await apagar(armazem, { caminho: busca.get('caminho') ?? '', versao: busca.get('versao') ?? '' }))
  }
  throw new Falha(405, 'Pedido inválido.')
}

export const bilhetes = rotaDe(daPastaBilhetes)
export const registros = rotaDe(daPastaPosts)

export async function site(request: Request, armazem: Armazem): Promise<Response> {
  if (request.method === 'GET') return json(await abrirSite(armazem))
  conferirOrigem(request)
  const corpo: unknown = await request.json().catch(() => undefined)
  return json(await salvarSite(armazem, corpo))
}

const TIPOS: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }

export async function imagem(request: Request, armazem: Armazem): Promise<Response> {
  const caminho = caminhoDeFoto(new URL(request.url).searchParams.get('caminho') ?? '')
  const bytes = await armazem.imagem(caminho)
  if (!bytes) throw new Falha(404, 'Foto não encontrada.')
  const tipo = TIPOS[caminho.split('.').pop()!.toLowerCase()]
  return new Response(bytes, { headers: { 'Content-Type': tipo, 'Cache-Control': 'private, max-age=600', 'X-Content-Type-Options': 'nosniff' } })
}
