import type { Statsfm } from '../site'

/* uma consulta só por visita, mesmo voltando várias vezes à página inicial */
const asked = new Map<string, Promise<string | undefined>>()

async function ask(query: string): Promise<string | undefined> {
  try {
    const r = await fetch(`/api/ouvindo?${query}`)
    if (!r.ok) return undefined
    const body: unknown = await r.json()
    if (typeof body !== 'object' || body === null || !('artista' in body)) return undefined
    return typeof body.artista === 'string' && body.artista ? body.artista : undefined
  } catch {
    return undefined
  }
}

export function topArtist({ usuario, periodo }: Statsfm): Promise<string | undefined> {
  const query = new URLSearchParams({ usuario, periodo }).toString()
  const known = asked.get(query) ?? ask(query)
  asked.set(query, known)
  return known
}
