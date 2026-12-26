import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { type Armazem, Falha } from './armazem.js'
import { DONO, VOLTA } from './config.js'
import { armazemGithub } from './github.js'

/*
  Entrada no painel com a conta do GitHub (aplicativo maylog-panel).
  O acesso que o GitHub dá fica num cookie cifrado que o código da página não consegue ler, e só vale para o
  maylog-content. Ele vence em 8 horas e é renovado sozinho por até 6 meses; depois, é só entrar de novo.
  Variáveis na Vercel: PANEL_GITHUB_CLIENT_ID e PANEL_GITHUB_CLIENT_SECRET.
*/

export interface Sessao {
  token: string
  venceEm?: number
  renovar?: string
}

const COOKIE = '__Host-painel'
const ESTADO = '__Host-painel-estado'
const SEIS_MESES = 180 * 86400

function credenciais() {
  const id = process.env.PANEL_GITHUB_CLIENT_ID?.trim()
  const segredo = process.env.PANEL_GITHUB_CLIENT_SECRET?.trim()
  if (!id || !segredo) throw new Falha(500, 'Faltam na Vercel as variáveis PANEL_GITHUB_CLIENT_ID e PANEL_GITHUB_CLIENT_SECRET.')
  return { id, segredo }
}

const chave = () => createHash('sha256').update(`maylog-painel:${credenciais().segredo}`).digest()

function cifrar(sessao: Sessao): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', chave(), iv)
  const corpo = Buffer.concat([c.update(JSON.stringify(sessao), 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString('base64url')
}

function decifrar(valor: string): Sessao | undefined {
  const b = Buffer.from(valor, 'base64url')
  if (b.length < 29) return undefined
  const segredo = chave()
  try {
    const d = createDecipheriv('aes-256-gcm', segredo, b.subarray(0, 12), { authTagLength: 16 })
    d.setAuthTag(b.subarray(12, 28))
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')) as Sessao
  } catch {
    return undefined
  }
}

function cookie(request: Request, nome: string): string | undefined {
  const pares = (request.headers.get('cookie') ?? '').split(/;\s*/)
  return pares.find((p) => p.startsWith(`${nome}=`))?.slice(nome.length + 1)
}

/* o do estado precisa de Lax: ele é lido na volta, que vem do site do GitHub */
const escrever = (nome: string, valor: string, segundos: number, sameSite: 'Strict' | 'Lax') =>
  `${nome}=${valor}; Path=/; Max-Age=${segundos}; HttpOnly; Secure; SameSite=${sameSite}`

export const guardar = (s: Sessao) => escrever(COOKIE, cifrar(s), SEIS_MESES, 'Strict')
export const esquecer = () => escrever(COOKIE, '', 0, 'Strict')

/* endereço do GitHub para entrar, e o código que prova, na volta, que o pedido saiu daqui */
export function comecarEntrada(): { url: string; cookie: string } {
  const estado = randomBytes(24).toString('base64url')
  const url = new URL('https://github.com/login/oauth/authorize')
  url.search = new URLSearchParams({ client_id: credenciais().id, redirect_uri: VOLTA, state: estado, allow_signup: 'false' }).toString()
  return { url: url.href, cookie: escrever(ESTADO, estado, 600, 'Lax') }
}
export const limparEstado = () => escrever(ESTADO, '', 0, 'Lax')

async function pedirToken(campos: Record<string, string>): Promise<Sessao | undefined> {
  const { id, segredo } = credenciais()
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: id, client_secret: segredo, ...campos }),
    signal: AbortSignal.timeout(15000)
  })
  if (!r.ok) throw new Falha(502, 'O GitHub não respondeu. Tente de novo em instantes.')
  const t = (await r.json()) as { access_token?: string; expires_in?: number; refresh_token?: string }
  if (!t.access_token) return undefined
  return { token: t.access_token, venceEm: t.expires_in ? Date.now() + t.expires_in * 1000 : undefined, renovar: t.refresh_token }
}

/* termina a entrada: só a conta dona do blog passa */
export async function terminarEntrada(request: Request): Promise<Sessao> {
  const busca = new URL(request.url).searchParams
  const estado = cookie(request, ESTADO)
  if (!estado || estado !== busca.get('state')) throw new Falha(400, 'A entrada demorou ou começou em outra aba. Tente de novo.')
  const codigo = busca.get('code')
  const sessao = codigo ? await pedirToken({ code: codigo, redirect_uri: VOLTA }) : undefined
  if (!sessao) throw new Falha(400, 'O GitHub não confirmou a entrada. Tente de novo.')
  const r = await fetch('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${sessao.token}`, 'User-Agent': 'painel-blog' },
    signal: AbortSignal.timeout(15000)
  })
  const { login } = (r.ok ? await r.json() : {}) as { login?: string }
  if (login?.toLowerCase() !== DONO) throw new Falha(403, 'Esta conta do GitHub não tem acesso ao painel.')
  return sessao
}

/* renova o acesso perto de vencer; só o endereço da sessão chama, porque cada renovação vale uma vez */
export async function conferirSessao(request: Request): Promise<{ ok: boolean; cookie?: string }> {
  const valor = cookie(request, COOKIE)
  const sessao = valor ? decifrar(valor) : undefined
  if (!sessao) return { ok: false }
  if (!sessao.venceEm || sessao.venceEm - Date.now() > 10 * 60_000) return { ok: true }
  const nova = sessao.renovar ? await pedirToken({ grant_type: 'refresh_token', refresh_token: sessao.renovar }) : undefined
  return nova ? { ok: true, cookie: guardar(nova) } : { ok: false, cookie: esquecer() }
}

export function armazemDaSessao(request: Request): Armazem {
  const valor = cookie(request, COOKIE)
  const sessao = valor ? decifrar(valor) : undefined
  if (!sessao || (sessao.venceEm && sessao.venceEm < Date.now())) throw new Falha(401, 'Sua entrada venceu. Entre de novo.')
  return armazemGithub(sessao.token)
}
