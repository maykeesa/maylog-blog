import { Falha } from '../_painel/armazem.js'
import { SITE } from '../_painel/config.js'
import { guardar, limparEstado, terminarEntrada } from '../_painel/sessao.js'

/* Para onde o GitHub devolve depois da entrada (é o "Redirect URI" do aplicativo). */
export async function GET(request: Request) {
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Set-Cookie': limparEstado() })
  try {
    headers.append('Set-Cookie', guardar(await terminarEntrada(request)))
    headers.set('Location', `${SITE}/admin`)
  } catch (e) {
    if (!(e instanceof Falha)) console.error('[painel]', e)
    const motivo = e instanceof Falha ? e.message : 'Não deu para entrar. Tente de novo.'
    headers.set('Location', `${SITE}/admin?erro=${encodeURIComponent(motivo)}`)
  }
  return new Response(null, { status: 302, headers })
}
