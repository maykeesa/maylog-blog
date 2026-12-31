/*
  Artista mais ouvido no período, para o "ouvindo" do bloco agora. Função da Vercel em maylog.net/api/ouvindo.
    GET ?usuario=maykeesa&periodo=days  → {"artista": "ANGRA"}
  O usuário e o período vêm do conteudo/site.yml. Os dados são do stats.fm, que não pede chave, mas não
  documenta a API: se ela mudar, a página volta sozinha para o texto do conteudo/site.yml.
  A resposta certa fica guardada por um dia na Vercel; um erro, por no máximo 5 minutos.
*/

const PERIODOS = ['days', 'weeks', 'months', 'lifetime']
const DIA = 86400

function fail(status: number, erro: string) {
  return Response.json({ erro }, { status, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' } })
}

/* resposta do stats.fm: { items: [{ artist: { name, … } }] } */
function firstArtist(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('items' in body) || !Array.isArray(body.items)) return undefined
  const first: unknown = body.items[0]
  if (typeof first !== 'object' || first === null || !('artist' in first)) return undefined
  const artist = first.artist
  if (typeof artist !== 'object' || artist === null || !('name' in artist)) return undefined
  return typeof artist.name === 'string' && artist.name ? artist.name : undefined
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const usuario = params.get('usuario') ?? ''
  const periodo = params.get('periodo') ?? ''
  if (!/^[\w.-]{1,40}$/.test(usuario) || !PERIODOS.includes(periodo)) return fail(400, 'usuário ou período inválido')
  try {
    const url = `https://api.stats.fm/api/v1/users/${encodeURIComponent(usuario)}/top/artists?range=${periodo}&limit=1`
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) return fail(502, `o stats.fm respondeu ${r.status}`)
    const artista = firstArtist(await r.json())
    if (!artista) return fail(404, 'nada ouvido no período')
    return Response.json(
      { artista },
      { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${DIA}, stale-while-revalidate=${DIA}` } }
    )
  } catch {
    return fail(502, 'o stats.fm não respondeu')
  }
}
