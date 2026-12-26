import { responder } from '../_painel/rotas.js'
import { comecarEntrada } from '../_painel/sessao.js'

/* Começa a entrada no painel: manda para a tela do GitHub. */
export function GET() {
  return responder(async () => {
    const { url, cookie } = comecarEntrada()
    return new Response(null, { status: 302, headers: { Location: url, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } })
  })
}
